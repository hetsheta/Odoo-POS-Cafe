from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.base import get_db
from app.models import Booking, Customer, Order
from app.schemas import CustomerCreate, CustomerOut, OrderOut

router = APIRouter()


@router.get("", response_model=List[CustomerOut])
def list_customers(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return db.query(Customer).filter(Customer.is_active == True).order_by(Customer.created_at.desc()).all()


@router.post("", response_model=CustomerOut)
def create_customer(data: CustomerCreate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    if data.email and db.query(Customer).filter(Customer.email == data.email).first():
        raise HTTPException(400, "Customer email already exists")
    if data.phone and db.query(Customer).filter(Customer.phone == data.phone).first():
        raise HTTPException(400, "Customer phone already exists")
    customer = Customer(**data.model_dump())
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer


@router.put("/{customer_id}", response_model=CustomerOut)
def update_customer(customer_id: int, data: CustomerCreate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    customer = db.query(Customer).filter(Customer.id == customer_id, Customer.is_active == True).first()
    if not customer:
        raise HTTPException(404, "Customer not found")
    for key, value in data.model_dump().items():
        setattr(customer, key, value)
    db.commit()
    db.refresh(customer)
    return customer


@router.delete("/{customer_id}")
def delete_customer(customer_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    customer = db.query(Customer).filter(Customer.id == customer_id, Customer.is_active == True).first()
    if not customer:
        raise HTTPException(404, "Customer not found")
    customer.is_active = False
    db.commit()
    return {"ok": True}


@router.get("/{customer_id}/orders", response_model=List[OrderOut])
def customer_orders(customer_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    customer = db.query(Customer).filter(Customer.id == customer_id, Customer.is_active == True).first()
    if not customer:
        raise HTTPException(404, "Customer not found")

    booking_table_ids = [
        booking.table_id
        for booking in db.query(Booking).filter(Booking.customer_id == customer_id, Booking.table_id.isnot(None)).all()
    ]

    filters = [Order.customer_id == customer_id]
    if booking_table_ids:
        filters.append(and_(Order.customer_id.is_(None), Order.table_id.in_(booking_table_ids)))

    query = db.query(Order).filter(or_(*filters))
    return query.order_by(Order.created_at.desc()).all()
