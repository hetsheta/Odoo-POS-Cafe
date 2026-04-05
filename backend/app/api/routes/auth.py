from datetime import datetime, timedelta
from random import randint

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import create_access_token, get_current_user, hash_password, verify_password
from app.db.base import get_db
from app.models import PasswordResetOTP, User
from app.schemas import (
    ForgotPasswordOtpRequest,
    ForgotPasswordOtpResponse,
    ForgotPasswordReset,
    Token,
    UserCreate,
    UserLogin,
    UserOut,
)
from app.services.email import send_reset_otp_email

router = APIRouter()

OTP_EXPIRY_MINUTES = 10


@router.post("/signup", response_model=Token)
def signup(data: UserCreate, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == data.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(
        name=data.name,
        email=data.email,
        hashed_password=hash_password(data.password),
        role=data.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": user.email})
    return Token(access_token=token, token_type="bearer", user=UserOut.model_validate(user))


@router.post("/login", response_model=Token)
def login(data: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Email not found")
    if not verify_password(data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect password")

    token = create_access_token({"sub": user.email})
    return Token(access_token=token, token_type="bearer", user=UserOut.model_validate(user))


@router.post("/forgot-password/request-otp", response_model=ForgotPasswordOtpResponse)
def request_forgot_password_otp(data: ForgotPasswordOtpRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Email not found")

    db.query(PasswordResetOTP).filter(
        PasswordResetOTP.user_id == user.id,
        PasswordResetOTP.is_used.is_(False),
    ).update({"is_used": True}, synchronize_session=False)

    otp = f"{randint(0, 999999):06d}"
    reset_otp = PasswordResetOTP(
        user_id=user.id,
        otp_code=otp,
        expires_at=datetime.utcnow() + timedelta(minutes=OTP_EXPIRY_MINUTES),
    )
    db.add(reset_otp)
    db.commit()

    send_reset_otp_email(user.email, otp, OTP_EXPIRY_MINUTES)

    return ForgotPasswordOtpResponse(
        message="OTP generated successfully",
        expires_in_seconds=OTP_EXPIRY_MINUTES * 60,
    )


@router.post("/forgot-password/reset")
def reset_password_with_otp(data: ForgotPasswordReset, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Email not found")

    reset_otp = (
        db.query(PasswordResetOTP)
        .filter(
            PasswordResetOTP.user_id == user.id,
            PasswordResetOTP.otp_code == data.otp,
            PasswordResetOTP.is_used.is_(False),
        )
        .order_by(PasswordResetOTP.created_at.desc())
        .first()
    )

    if not reset_otp:
        raise HTTPException(status_code=400, detail="Invalid OTP")
    if reset_otp.expires_at < datetime.utcnow():
        raise HTTPException(status_code=400, detail="OTP has expired")

    user.hashed_password = hash_password(data.new_password)
    reset_otp.is_used = True
    db.commit()
    return {"message": "Password updated successfully"}


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return current_user
