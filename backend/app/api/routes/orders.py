from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from app.db.base import get_db
from app.models import Customer, Order, OrderItem, Product, RestaurantTable
from app.schemas import OrderCreate, OrderOut
from app.core.security import get_current_user
from app.models import User
import random, string

router = APIRouter()

def gen_order_number():
    return "ORD-" + "".join(random.choices(string.digits, k=6))

@router.post("", response_model=OrderOut)
def create_order(data: OrderCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    customer = None
    if data.customer_id:
        customer = db.query(Customer).filter(Customer.id == data.customer_id, Customer.is_active == True).first()
        if not customer:
            raise HTTPException(404, "Customer not found")

    order = Order(
        order_number=gen_order_number(),
        session_id=data.session_id,
        table_id=data.table_id,
        customer_id=customer.id if customer else None,
        cashier_id=current_user.id,
        customer_name=customer.name if customer else None,
        customer_phone=customer.phone if customer else None,
        customer_email=customer.email if customer else None,
        notes=data.notes,
    )
    db.add(order); db.flush()
    for item in data.items:
        product = db.query(Product).filter(Product.id == item.product_id).first()
        if not product: continue
        db.add(OrderItem(
            order_id=order.id,
            product_id=product.id,
            product_name=product.name,
            quantity=item.quantity,
            unit_price=product.price,
            variant_info=item.variant_info,
        ))
    if data.table_id:
        t = db.query(RestaurantTable).filter(RestaurantTable.id == data.table_id).first()
        if t: t.status = "occupied"
    db.commit(); db.refresh(order)
    return order

@router.get("", response_model=List[OrderOut])
def list_orders(session_id: Optional[int] = None, status: Optional[str] = None, db: Session = Depends(get_db), _=Depends(get_current_user)):
    q = db.query(Order)
    if session_id: q = q.filter(Order.session_id == session_id)
    if status: q = q.filter(Order.status == status)
    return q.order_by(Order.created_at.desc()).all()

@router.get("/{order_id}", response_model=OrderOut)
def get_order(order_id: int, db: Session = Depends(get_db)):
    o = db.query(Order).filter(Order.id == order_id).first()
    if not o: raise HTTPException(404, "Not found")
    return o

@router.put("/{order_id}/items")
def update_order_items(order_id: int, data: OrderCreate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order: raise HTTPException(404, "Not found")
    customer = None
    if data.customer_id:
        customer = db.query(Customer).filter(Customer.id == data.customer_id, Customer.is_active == True).first()
        if not customer:
            raise HTTPException(404, "Customer not found")
    order.customer_id = customer.id if customer else None
    order.customer_name = customer.name if customer else None
    order.customer_phone = customer.phone if customer else None
    order.customer_email = customer.email if customer else None
    order.table_id = data.table_id
    order.session_id = data.session_id
    order.notes = data.notes
    db.query(OrderItem).filter(OrderItem.order_id == order_id).delete()
    for item in data.items:
        product = db.query(Product).filter(Product.id == item.product_id).first()
        if not product: continue
        db.add(OrderItem(
            order_id=order.id, product_id=product.id, product_name=product.name,
            quantity=item.quantity, unit_price=product.price, variant_info=item.variant_info,
        ))
    db.commit(); db.refresh(order)
    return OrderOut.model_validate(order)

@router.post("/{order_id}/send-to-kitchen")
async def send_to_kitchen(order_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    from app.models import KDSTicket
    from app.services.kds_manager import kds_manager
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order: raise HTTPException(404, "Not found")
    existing = db.query(KDSTicket).filter(KDSTicket.order_id == order_id).first()
    if not existing:
        ticket = KDSTicket(order_id=order_id)
        db.add(ticket)
    order.status = "sent_to_kitchen"
    db.commit(); db.refresh(order)
    await kds_manager.broadcast({"event": "new_order", "order_id": order_id, "order_number": order.order_number})
    return {"ok": True}

@router.delete("/{order_id}")
def cancel_order(order_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    o = db.query(Order).filter(Order.id == order_id).first()
    if not o: raise HTTPException(404, "Not found")
    o.status = "cancelled"
    if o.table_id:
        t = db.query(RestaurantTable).filter(RestaurantTable.id == o.table_id).first()
        if t: t.status = "free"
    db.commit()
    return {"ok": True}
