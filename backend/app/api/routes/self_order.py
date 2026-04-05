from datetime import datetime
import base64
import io
import random
import string
from typing import List

import qrcode
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import get_current_user
from app.db.base import get_db
from app.models import Category, Customer, KDSTicket, Order, OrderItem, POSSession, Product, RestaurantTable, SelfOrderToken, User
from app.schemas import (
    CategoryOut,
    ProductOut,
    SelfOrderCreate,
    SelfOrderMenuOut,
    SelfOrderQrOut,
    SelfOrderStatusOut,
    SelfOrderTableTokenCreate,
    SelfOrderTableTokenOut,
    TableOut,
)

router = APIRouter()


def generate_token(length: int = 10) -> str:
    alphabet = string.ascii_uppercase + string.digits
    return "".join(random.choices(alphabet, k=length))


def generate_order_number() -> str:
    return "ORD-" + "".join(random.choices(string.digits, k=6))


def resolve_public_base_url() -> str:
    return (settings.FRONTEND_PUBLIC_URL or "http://localhost:3000").rstrip("/")


def build_public_url(token: str) -> str:
    return f"{resolve_public_base_url()}/self-order/{token}"


def serialize_token(token: SelfOrderToken) -> SelfOrderTableTokenOut:
    return SelfOrderTableTokenOut(
        id=token.id,
        token=token.token,
        table_id=token.table_id,
        session_id=token.session_id,
        is_used=token.is_used,
        created_at=token.created_at,
        order_url=build_public_url(token.token),
    )


@router.get("/tokens", response_model=List[SelfOrderTableTokenOut])
def list_tokens(db: Session = Depends(get_db), _=Depends(get_current_user)):
    tokens = db.query(SelfOrderToken).order_by(SelfOrderToken.created_at.desc()).all()
    return [serialize_token(token) for token in tokens]


@router.post("/tokens", response_model=SelfOrderTableTokenOut)
def create_token(
    data: SelfOrderTableTokenCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    table = db.query(RestaurantTable).filter(RestaurantTable.id == data.table_id).first()
    if not table:
        raise HTTPException(404, "Table not found")

    session = None
    if data.session_id:
        session = db.query(POSSession).filter(POSSession.id == data.session_id, POSSession.is_open == True).first()
    else:
        session = db.query(POSSession).filter(POSSession.is_open == True).order_by(POSSession.opened_at.desc()).first()

    if not session:
        raise HTTPException(400, "Open a POS session before generating a self-order QR")

    existing = (
        db.query(SelfOrderToken)
        .filter(SelfOrderToken.table_id == table.id, SelfOrderToken.session_id == session.id)
        .first()
    )
    if existing:
        return serialize_token(existing)

    token = SelfOrderToken(
        token=generate_token(),
        table_id=table.id,
        session_id=session.id,
        is_used=False,
    )
    db.add(token)
    db.commit()
    db.refresh(token)
    return serialize_token(token)


@router.get("/tokens/{token_id}/qr", response_model=SelfOrderQrOut)
def get_token_qr(token_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    token = db.query(SelfOrderToken).filter(SelfOrderToken.id == token_id).first()
    if not token:
        raise HTTPException(404, "Self-order token not found")

    order_url = build_public_url(token.token)
    image = qrcode.make(order_url)
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    qr_base64 = base64.b64encode(buffer.getvalue()).decode()

    return SelfOrderQrOut(
        token=token.token,
        order_url=order_url,
        qr_base64=f"data:image/png;base64,{qr_base64}",
    )


@router.get("/menu/{token}", response_model=SelfOrderMenuOut)
def get_self_order_menu(token: str, db: Session = Depends(get_db)):
    token_row = db.query(SelfOrderToken).filter(SelfOrderToken.token == token).first()
    if not token_row:
        raise HTTPException(404, "Invalid self-order link")

    table = db.query(RestaurantTable).filter(RestaurantTable.id == token_row.table_id).first()
    session = db.query(POSSession).filter(POSSession.id == token_row.session_id, POSSession.is_open == True).first()
    if not table or not session:
        raise HTTPException(400, "This self-order link is no longer active")

    products = db.query(Product).filter(Product.is_active == True).all()
    categories = db.query(Category).all()
    return SelfOrderMenuOut(
        token=token_row.token,
        session_id=session.id,
        table=TableOut.model_validate(table),
        categories=[CategoryOut.model_validate(category) for category in categories],
        products=[ProductOut.model_validate(product) for product in products],
    )


@router.post("/orders")
def create_self_order(data: SelfOrderCreate, db: Session = Depends(get_db)):
    token_row = db.query(SelfOrderToken).filter(SelfOrderToken.token == data.token).first()
    if not token_row:
        raise HTTPException(404, "Invalid self-order link")

    table = db.query(RestaurantTable).filter(RestaurantTable.id == token_row.table_id).first()
    session = db.query(POSSession).filter(POSSession.id == token_row.session_id, POSSession.is_open == True).first()
    if not table or not session:
        raise HTTPException(400, "This self-order link is no longer active")

    if not data.items:
        raise HTTPException(400, "Add at least one item before placing the order")

    customer = None
    normalized_email = data.customer_email.strip().lower() if data.customer_email else None
    normalized_phone = data.customer_phone.strip() if data.customer_phone else None
    if normalized_email:
        customer = db.query(Customer).filter(Customer.email == normalized_email, Customer.is_active == True).first()
    if not customer and normalized_phone:
        customer = db.query(Customer).filter(Customer.phone == normalized_phone, Customer.is_active == True).first()
    if not customer:
        customer = Customer(
            name=data.customer_name.strip(),
            email=normalized_email,
            phone=normalized_phone,
            notes="Created from self-order",
            is_active=True,
        )
        db.add(customer)
        db.flush()
    else:
        customer.name = data.customer_name.strip()
        if normalized_email:
            customer.email = normalized_email
        if normalized_phone:
            customer.phone = normalized_phone

    order = Order(
        order_number=generate_order_number(),
        session_id=session.id,
        table_id=table.id,
        customer_id=customer.id if customer else None,
        cashier_id=None,
        customer_name=data.customer_name.strip(),
        customer_phone=normalized_phone,
        customer_email=normalized_email,
        status="sent_to_kitchen",
        is_self_order=True,
        self_order_token=token_row.token,
        notes=data.notes,
        created_at=datetime.utcnow(),
    )
    db.add(order)
    db.flush()

    created_items = 0
    for item in data.items:
        product = db.query(Product).filter(Product.id == item.product_id, Product.is_active == True).first()
        if not product:
            continue
        db.add(
            OrderItem(
                order_id=order.id,
                product_id=product.id,
                product_name=product.name,
                quantity=item.quantity,
                unit_price=product.price,
                variant_info=item.variant_info,
            )
        )
        created_items += 1

    if not created_items:
        raise HTTPException(400, "Selected products are no longer available")

    table.status = "occupied"
    token_row.is_used = True
    db.add(KDSTicket(order_id=order.id))
    db.commit()
    db.refresh(order)

    return {
        "ok": True,
        "order_id": order.id,
        "order_number": order.order_number,
        "table_number": table.table_number,
    }


@router.get("/orders/{order_id}/status", response_model=SelfOrderStatusOut)
def get_self_order_status(order_id: int, token: str, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.id == order_id, Order.self_order_token == token, Order.is_self_order == True).first()
    if not order:
        raise HTTPException(404, "Self-order not found")

    table = db.query(RestaurantTable).filter(RestaurantTable.id == order.table_id).first()
    display_status = order.status
    if order.status not in {"paid", "cancelled"} and order.kds_ticket:
        if order.kds_ticket.status == "preparing":
            display_status = "preparing"
        elif order.kds_ticket.status == "completed":
            display_status = "completed"
        else:
            display_status = "sent_to_kitchen"

    return SelfOrderStatusOut(
        order_id=order.id,
        order_number=order.order_number,
        table_number=table.table_number if table else "Takeaway",
        customer_name=order.customer_name,
        customer_phone=order.customer_phone,
        customer_email=order.customer_email,
        status=display_status,
        notes=order.notes,
        created_at=order.created_at,
        paid_at=order.paid_at,
        payment_method=order.payment.method if order.payment else None,
        amount_paid=order.payment.amount if order.payment else None,
        items=order.items,
    )
