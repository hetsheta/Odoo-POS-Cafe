from datetime import datetime, timedelta
from io import BytesIO

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from sqlalchemy.orm import Session, joinedload

from app.core.security import get_current_user
from app.db.base import get_db
from app.models import Order

router = APIRouter()


def filter_orders_by_period(orders, period: str):
    now = datetime.utcnow()

    if period == "today":
        return [order for order in orders if order.created_at.date() == now.date()]
    if period == "week":
        week_start = now - timedelta(days=7)
        return [order for order in orders if order.created_at >= week_start]
    if period == "month":
        return [
            order
            for order in orders
            if order.created_at.month == now.month and order.created_at.year == now.year
        ]
    return orders


def get_order_total(order):
    return sum(item.unit_price * item.quantity for item in order.items)


def get_orders(db: Session):
    return (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.payment))
        .order_by(Order.created_at.desc())
        .all()
    )


@router.get("/summary")
def summary(period: str = "today", db: Session = Depends(get_db), _=Depends(get_current_user)):
    orders = filter_orders_by_period(get_orders(db), period)
    paid_orders = [order for order in orders if order.status == "paid"]
    total_sales = sum(get_order_total(order) for order in paid_orders)
    avg_order = total_sales / len(paid_orders) if paid_orders else 0
    tables_served = len({order.table_id for order in orders if order.table_id})

    return {
        "total_sales": total_sales,
        "total_orders": len(orders),
        "avg_order": avg_order,
        "tables_served": tables_served,
    }


@router.get("/export/pdf")
def export_pdf(period: str = "today", db: Session = Depends(get_db), _=Depends(get_current_user)):
    orders = filter_orders_by_period(get_orders(db), period)
    buffer = BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    pdf.setTitle("POS Orders Report")
    pdf.setFont("Helvetica-Bold", 16)
    pdf.drawString(40, height - 50, f"Orders Report - {period.title()}")
    pdf.setFont("Helvetica", 10)
    pdf.drawString(40, height - 70, f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}")

    y = height - 100
    for order in orders:
        total = get_order_total(order)
        payment_method = order.payment.method if order.payment else "-"
        line = f"{order.order_number} | {order.status} | {payment_method} | {total:.2f}"
        pdf.drawString(40, y, line)
        y -= 18
        if y < 60:
            pdf.showPage()
            pdf.setFont("Helvetica", 10)
            y = height - 50

    pdf.save()
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="orders-report-{period}.pdf"'},
    )


@router.get("/export/xlsx")
def export_xlsx(period: str = "today", db: Session = Depends(get_db), _=Depends(get_current_user)):
    orders = filter_orders_by_period(get_orders(db), period)
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Orders"
    sheet.append(["Order Number", "Status", "Table", "Items", "Amount", "Payment Method", "Created At"])

    for order in orders:
        sheet.append([
            order.order_number,
            order.status,
            order.table_id or "Takeaway",
            len(order.items),
            get_order_total(order),
            order.payment.method if order.payment else "-",
            order.created_at.strftime("%Y-%m-%d %H:%M:%S"),
        ])

    buffer = BytesIO()
    workbook.save(buffer)
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="orders-report-{period}.xlsx"'},
    )
