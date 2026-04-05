from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from datetime import datetime
from app.db.base import get_db
from app.models import Payment, Order, RestaurantTable
from app.schemas import PaymentCreate, PaymentOut, ReceiptEmailRequest, ReceiptEmailResponse
from app.core.security import get_current_user
from app.services.email import send_email
import qrcode, io, base64
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas

router = APIRouter()


def _draw_line(pdf, text, x, y, font_name="Helvetica", font_size=10):
    pdf.setFont(font_name, font_size)
    pdf.drawString(x, y, text)
    return y - (font_size + 6)


def _draw_right(pdf, text, right_x, y, font_name="Helvetica", font_size=10):
    pdf.setFont(font_name, font_size)
    width = stringWidth(text, font_name, font_size)
    pdf.drawString(right_x - width, y, text)
    return y


def _build_receipt_pdf(order: Order, payment: Payment) -> io.BytesIO:
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4
    left = 50
    right = width - 50
    y = height - 50
    box_width = right - left

    pdf.setTitle(f"{order.order_number}-invoice")
    pdf.setStrokeColor(colors.HexColor("#e5e7eb"))
    pdf.setFillColor(colors.HexColor("#111827"))
    pdf.roundRect(left, y - 72, box_width, 72, 12, stroke=1, fill=0)
    pdf.setFont("Helvetica-Bold", 22)
    pdf.drawString(left + 16, y - 24, "Odoo Cafe")
    pdf.setFont("Helvetica-Bold", 12)
    pdf.drawString(left + 16, y - 44, "TAX INVOICE")
    pdf.setFont("Helvetica", 10)
    _draw_right(pdf, f"Invoice No: {order.order_number}", right - 16, y - 24)
    _draw_right(pdf, f"Invoice Date: {payment.paid_at.strftime('%d %b %Y, %I:%M %p')}", right - 16, y - 42)
    y -= 96

    pdf.roundRect(left, y - 88, box_width, 88, 12, stroke=1, fill=0)
    y = _draw_line(pdf, f"Billed To: Table {order.table.table_number if order.table else 'Takeaway'}", left + 16, y - 20, "Helvetica-Bold", 11)
    y = _draw_line(pdf, f"Payment Method: {payment.method.upper()}", left + 16, y)
    y = _draw_line(pdf, f"Order Created: {order.created_at.strftime('%d %b %Y, %I:%M %p')}", left + 16, y)
    y = _draw_line(pdf, f"Paid At: {payment.paid_at.strftime('%d %b %Y, %I:%M %p')}", left + 16, y)

    if order.notes:
        y = _draw_line(pdf, f"Notes: {order.notes}", left + 16, y)

    y -= 18

    pdf.setFillColor(colors.HexColor("#f9fafb"))
    pdf.roundRect(left, y - 28, box_width, 28, 8, stroke=0, fill=1)
    pdf.setFillColor(colors.HexColor("#111827"))
    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(left + 14, y - 18, "Item")
    pdf.drawString(right - 185, y - 18, "Qty")
    pdf.drawString(right - 135, y - 18, "Rate")
    _draw_right(pdf, "Line Total", right - 14, y - 18, "Helvetica-Bold", 10)
    y -= 44

    subtotal = 0.0
    for item in order.items:
        amount = item.unit_price * item.quantity
        subtotal += amount

        name = item.product_name
        if item.variant_info:
            name = f"{name} ({item.variant_info})"

        y = _draw_line(pdf, name, left + 4, y)
        _draw_right(pdf, str(item.quantity), right - 140, y + 16)
        _draw_right(pdf, f"{item.unit_price:.2f}", right - 80, y + 16)
        _draw_right(pdf, f"{amount:.2f}", right - 4, y + 16)
        if y < 120:
            pdf.showPage()
            y = height - 50

    total = round(payment.amount, 2)
    total_tax = round(max(total - subtotal, 0), 2)

    y -= 8
    pdf.line(left, y, right, y)
    y -= 24

    _draw_line(pdf, "Subtotal", left + 250, y)
    _draw_right(pdf, f"INR {subtotal:.2f}", right - 4, y)
    y -= 18
    _draw_line(pdf, "GST / Tax", left + 250, y)
    _draw_right(pdf, f"INR {total_tax:.2f}", right - 4, y)
    y -= 28
    summary_left = left + 230
    summary_width = right - summary_left

    pdf.setFillColor(colors.HexColor("#fff7ed"))
    pdf.roundRect(summary_left, y - 16, summary_width, 38, 8, stroke=0, fill=1)
    pdf.setFillColor(colors.HexColor("#111827"))
    pdf.setFont("Helvetica-Bold", 12)
    pdf.drawString(summary_left + 16, y, "Grand Total")
    _draw_right(pdf, f"INR {total:.2f}", right - 12, y, "Helvetica-Bold", 12)
    y -= 44

    pdf.setFont("Helvetica", 10)
    pdf.drawString(summary_left + 16, y, f"Amount Paid: INR {payment.amount:.2f}")

    y -= 32
    pdf.setFont("Helvetica", 9)
    pdf.drawCentredString(width / 2, y, "Thank you for dining with Odoo Cafe")
    pdf.drawCentredString(width / 2, y - 14, "This is a system generated invoice.")
    pdf.save()
    buffer.seek(0)
    return buffer

@router.post("", response_model=PaymentOut)
def process_payment(data: PaymentCreate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    order = db.query(Order).filter(Order.id == data.order_id).first()
    if not order: raise HTTPException(404, "Order not found")
    existing = db.query(Payment).filter(Payment.order_id == data.order_id).first()
    if existing: raise HTTPException(400, "Already paid")
    payment = Payment(order_id=data.order_id, method=data.method, amount=data.amount)
    db.add(payment)
    order.status = "paid"
    order.paid_at = datetime.utcnow()
    if order.table_id:
        t = db.query(RestaurantTable).filter(RestaurantTable.id == order.table_id).first()
        if t: t.status = "free"
    db.commit(); db.refresh(payment)
    return payment

@router.get("/qr/{upi_id}")
def generate_qr(upi_id: str, amount: float = 0.0):
    upi_url = f"upi://pay?pa={upi_id}&am={amount:.2f}&cu=INR"
    img = qrcode.make(upi_url)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode()
    return {"qr_base64": f"data:image/png;base64,{b64}", "upi_url": upi_url}

@router.get("/order/{order_id}", response_model=PaymentOut)
def get_payment(order_id: int, db: Session = Depends(get_db)):
    p = db.query(Payment).filter(Payment.order_id == order_id).first()
    if not p: raise HTTPException(404, "Not found")
    return p


@router.get("/receipt/{order_id}")
def download_receipt(order_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(404, "Order not found")

    payment = db.query(Payment).filter(Payment.order_id == order_id).first()
    if not payment:
        raise HTTPException(400, "Receipt is available only after payment")

    pdf_buffer = _build_receipt_pdf(order, payment)
    headers = {
        "Content-Disposition": f'attachment; filename="{order.order_number}-receipt.pdf"'
    }
    return StreamingResponse(pdf_buffer, media_type="application/pdf", headers=headers)


@router.post("/receipt/{order_id}/email", response_model=ReceiptEmailResponse)
def email_receipt(
    order_id: int,
    data: ReceiptEmailRequest,
    db: Session = Depends(get_db),
    _=Depends(get_current_user),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(404, "Order not found")

    payment = db.query(Payment).filter(Payment.order_id == order_id).first()
    if not payment:
        raise HTTPException(400, "Receipt is available only after payment")

    pdf_buffer = _build_receipt_pdf(order, payment)
    send_email(
        data.email,
        f"Odoo Cafe invoice for {order.order_number}",
        [
            "Hello,",
            "",
            f"Please find attached the invoice for order {order.order_number}.",
            f"Payment method: {payment.method.upper()}",
            f"Amount paid: INR {payment.amount:.2f}",
            "",
            "Thank you for dining with Odoo Cafe.",
        ],
        attachment_bytes=pdf_buffer.getvalue(),
        attachment_name=f"{order.order_number}-invoice.pdf",
        attachment_type="application/pdf",
    )
    return ReceiptEmailResponse(message="Receipt emailed successfully", email=data.email)
