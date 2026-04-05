from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
from app.db.base import get_db
from app.models import POSSession, PaymentMethod
from app.schemas import SessionOut, PaymentMethodCreate, PaymentMethodOut
from app.core.security import get_current_user
from app.models import User
from typing import List

router = APIRouter()

@router.post("/open", response_model=SessionOut)
def open_session(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing = db.query(POSSession).filter(POSSession.user_id == current_user.id, POSSession.is_open == True).first()
    if existing: return existing
    s = POSSession(user_id=current_user.id)
    db.add(s); db.commit(); db.refresh(s)
    return s

@router.post("/{session_id}/close", response_model=SessionOut)
def close_session(session_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    from app.models import Order, Payment
    s = db.query(POSSession).filter(POSSession.id == session_id).first()
    if not s: raise HTTPException(404, "Not found")
    total = sum(p.amount for p in db.query(Payment).join(Order).filter(Order.session_id == session_id).all())
    s.is_open = False
    s.closed_at = datetime.utcnow()
    s.closing_sale_amount = total
    db.commit(); db.refresh(s)
    return s

@router.get("/current", response_model=SessionOut)
def get_current_session(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    s = db.query(POSSession).filter(POSSession.user_id == current_user.id, POSSession.is_open == True).first()
    if not s: raise HTTPException(404, "No open session")
    return s

@router.get("/all", response_model=List[SessionOut])
def list_sessions(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return db.query(POSSession).order_by(POSSession.opened_at.desc()).all()

# Payment methods
@router.get("/payment-methods", response_model=List[PaymentMethodOut])
def list_payment_methods(db: Session = Depends(get_db)):
    return db.query(PaymentMethod).all()

@router.post("/payment-methods", response_model=PaymentMethodOut)
def create_payment_method(data: PaymentMethodCreate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    pm = PaymentMethod(**data.model_dump())
    db.add(pm); db.commit(); db.refresh(pm)
    return pm

@router.put("/payment-methods/{pm_id}/toggle", response_model=PaymentMethodOut)
def toggle_payment_method(pm_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    pm = db.query(PaymentMethod).filter(PaymentMethod.id == pm_id).first()
    if not pm: raise HTTPException(404, "Not found")
    pm.is_enabled = not pm.is_enabled
    db.commit(); db.refresh(pm)
    return pm
