from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.base import get_db
from app.models import Booking, Customer, RestaurantTable
from app.schemas import BookingCreate, BookingOut, BookingStatusUpdate

router = APIRouter()


def validate_table_capacity(table: Optional[RestaurantTable], party_size: int):
    if table and party_size > table.seats:
        raise HTTPException(
            status_code=400,
            detail=f"Party size ({party_size}) exceeds table capacity ({table.seats})",
        )


@router.get("", response_model=List[BookingOut])
def list_bookings(status: Optional[str] = None, db: Session = Depends(get_db), _=Depends(get_current_user)):
    query = db.query(Booking)
    if status:
        query = query.filter(Booking.status == status)
    return query.order_by(Booking.booking_time.asc()).all()


@router.post("", response_model=BookingOut)
def create_booking(data: BookingCreate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    if data.customer_id:
        customer = db.query(Customer).filter(Customer.id == data.customer_id, Customer.is_active == True).first()
        if not customer:
            raise HTTPException(404, "Customer not found")

    table = None
    if data.table_id:
        table = db.query(RestaurantTable).filter(RestaurantTable.id == data.table_id, RestaurantTable.is_active == True).first()
        if not table:
            raise HTTPException(404, "Table not found")
        validate_table_capacity(table, data.party_size)

    booking = Booking(**data.model_dump())
    db.add(booking)
    if table:
        table.status = "reserved"
    db.commit()
    db.refresh(booking)
    return booking


@router.put("/{booking_id}", response_model=BookingOut)
def update_booking(booking_id: int, data: BookingCreate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(404, "Booking not found")

    table = None
    if data.customer_id:
        customer = db.query(Customer).filter(Customer.id == data.customer_id, Customer.is_active == True).first()
        if not customer:
            raise HTTPException(404, "Customer not found")

    if data.table_id:
        table = db.query(RestaurantTable).filter(RestaurantTable.id == data.table_id, RestaurantTable.is_active == True).first()
        if not table:
            raise HTTPException(404, "Table not found")
        validate_table_capacity(table, data.party_size)

    if booking.table and booking.table_id != data.table_id and booking.status == "reserved":
        booking.table.status = "free"

    for key, value in data.model_dump().items():
        setattr(booking, key, value)
    if table and booking.status == "reserved":
        table.status = "reserved"
    db.commit()
    db.refresh(booking)
    return booking


@router.put("/{booking_id}/status", response_model=BookingOut)
def update_booking_status(booking_id: int, data: BookingStatusUpdate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(404, "Booking not found")

    booking.status = data.status
    if booking.table:
        if data.status == "reserved":
            booking.table.status = "reserved"
        elif data.status == "seated":
            booking.table.status = "occupied"
        elif data.status in {"completed", "cancelled"}:
            booking.table.status = "free"
    db.commit()
    db.refresh(booking)
    return booking


@router.delete("/{booking_id}")
def cancel_booking(booking_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(404, "Booking not found")
    booking.status = "cancelled"
    if booking.table:
        booking.table.status = "free"
    db.commit()
    return {"ok": True}
