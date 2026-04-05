from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session, joinedload

from app.core.security import get_current_user
from app.db.base import get_db
from app.models import KDSTicket, Order
from app.schemas import KDSTicketOut
from app.services.kds_manager import kds_manager

router = APIRouter()


@router.get("", response_model=list[KDSTicketOut])
def list_tickets(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return (
        db.query(KDSTicket)
        .options(
            joinedload(KDSTicket.order).joinedload(Order.items),
            joinedload(KDSTicket.order).joinedload(Order.payment),
        )
        .order_by(KDSTicket.sent_at.desc())
        .all()
    )


@router.put("/{ticket_id}/status", response_model=KDSTicketOut)
def update_ticket_status(ticket_id: int, status: str, db: Session = Depends(get_db), _=Depends(get_current_user)):
    ticket = (
        db.query(KDSTicket)
        .options(joinedload(KDSTicket.order).joinedload(Order.items), joinedload(KDSTicket.order).joinedload(Order.payment))
        .filter(KDSTicket.id == ticket_id)
        .first()
    )
    if not ticket:
        raise HTTPException(404, "Ticket not found")

    if status not in {"to_cook", "preparing", "completed"}:
        raise HTTPException(400, "Invalid status")

    ticket.status = status
    if status == "completed":
        for item in ticket.order.items:
            item.is_prepared = True

    db.commit()
    db.refresh(ticket)
    return ticket


@router.put("/{ticket_id}/items/{item_id}/prepared", response_model=KDSTicketOut)
def mark_item_prepared(ticket_id: int, item_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    ticket = (
        db.query(KDSTicket)
        .options(joinedload(KDSTicket.order).joinedload(Order.items), joinedload(KDSTicket.order).joinedload(Order.payment))
        .filter(KDSTicket.id == ticket_id)
        .first()
    )
    if not ticket:
        raise HTTPException(404, "Ticket not found")

    item = next((order_item for order_item in ticket.order.items if order_item.id == item_id), None)
    if not item:
        raise HTTPException(404, "Order item not found")

    item.is_prepared = True
    if ticket.order.items and all(order_item.is_prepared for order_item in ticket.order.items):
        ticket.status = "completed"

    db.commit()
    db.refresh(ticket)
    return ticket


@router.websocket("/ws")
async def kds_websocket(websocket: WebSocket):
    await kds_manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        kds_manager.disconnect(websocket)
