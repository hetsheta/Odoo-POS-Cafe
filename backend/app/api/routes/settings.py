from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.base import get_db
from app.models import StoreSetting
from app.schemas import StoreSettingOut, StoreSettingUpdate

router = APIRouter()


def get_or_create_settings(db: Session) -> StoreSetting:
    settings = db.query(StoreSetting).first()
    if settings:
        return settings

    settings = StoreSetting()
    db.add(settings)
    db.commit()
    db.refresh(settings)
    return settings


@router.get("/public", response_model=StoreSettingOut)
def get_public_settings(db: Session = Depends(get_db)):
    return get_or_create_settings(db)


@router.get("", response_model=StoreSettingOut)
def get_settings(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return get_or_create_settings(db)


@router.put("", response_model=StoreSettingOut)
def update_settings(data: StoreSettingUpdate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    settings = get_or_create_settings(db)
    for key, value in data.model_dump().items():
        setattr(settings, key, value)
    db.commit()
    db.refresh(settings)
    return settings
