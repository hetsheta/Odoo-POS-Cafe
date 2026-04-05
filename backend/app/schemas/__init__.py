from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime


# Auth
class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=6)
    role: str = "cashier"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class ForgotPasswordOtpRequest(BaseModel):
    email: EmailStr

class ForgotPasswordReset(BaseModel):
    email: EmailStr
    otp: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=6)

class ForgotPasswordOtpResponse(BaseModel):
    message: str
    expires_in_seconds: int

class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    model_config = {"from_attributes": True}

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserOut


# Customer
class CustomerCreate(BaseModel):
    name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    notes: Optional[str] = None

class CustomerOut(CustomerCreate):
    id: int
    is_active: bool
    created_at: datetime
    model_config = {"from_attributes": True}


# Store settings
class StoreSettingUpdate(BaseModel):
    store_name: str
    welcome_message: str
    footer_text: str
    primary_note: Optional[str] = None

class StoreSettingOut(StoreSettingUpdate):
    id: int
    updated_at: Optional[datetime] = None
    model_config = {"from_attributes": True}


# Product
class VariantCreate(BaseModel):
    attribute: str
    value: str
    extra_price: float = 0.0

class VariantOut(VariantCreate):
    id: int
    model_config = {"from_attributes": True}

class ProductCreate(BaseModel):
    name: str
    category_id: Optional[int] = None
    image_url: Optional[str] = None
    price: float
    unit: str = "pcs"
    tax_percent: float = 0.0
    description: Optional[str] = None
    variants: List[VariantCreate] = []

class ProductOut(BaseModel):
    id: int
    name: str
    category_id: Optional[int]
    image_url: Optional[str]
    price: float
    unit: str
    tax_percent: float
    description: Optional[str]
    is_active: bool
    variants: List[VariantOut] = []
    model_config = {"from_attributes": True}

class CategoryCreate(BaseModel):
    name: str
    send_to_kitchen: bool = True

class CategoryOut(CategoryCreate):
    id: int
    model_config = {"from_attributes": True}


# Floor / Table
class TableCreate(BaseModel):
    table_number: str
    seats: int = 4
    is_active: bool = True

class TableOut(TableCreate):
    id: int
    floor_id: int
    status: str
    model_config = {"from_attributes": True}

class FloorCreate(BaseModel):
    name: str

class FloorOut(FloorCreate):
    id: int
    tables: List[TableOut] = []
    model_config = {"from_attributes": True}

class BulkTableStatusUpdate(BaseModel):
    table_ids: List[int]
    status: str


# Booking
class BookingCreate(BaseModel):
    customer_id: Optional[int] = None
    table_id: Optional[int] = None
    guest_name: str
    guest_phone: Optional[str] = None
    guest_email: Optional[EmailStr] = None
    party_size: int = 2
    booking_time: datetime
    notes: Optional[str] = None

class BookingStatusUpdate(BaseModel):
    status: str

class BookingOut(BaseModel):
    id: int
    customer_id: Optional[int]
    table_id: Optional[int]
    guest_name: str
    guest_phone: Optional[str]
    guest_email: Optional[str]
    party_size: int
    booking_time: datetime
    status: str
    notes: Optional[str]
    created_at: datetime
    customer: Optional[CustomerOut] = None
    table: Optional[TableOut] = None
    model_config = {"from_attributes": True}


# Payment method
class PaymentMethodCreate(BaseModel):
    name: str
    type: str
    upi_id: Optional[str] = None

class PaymentMethodOut(PaymentMethodCreate):
    id: int
    is_enabled: bool
    model_config = {"from_attributes": True}


# Session
class SessionOut(BaseModel):
    id: int
    user_id: int
    opened_at: datetime
    closed_at: Optional[datetime]
    is_open: bool
    closing_sale_amount: float
    model_config = {"from_attributes": True}


# Order
class OrderItemCreate(BaseModel):
    product_id: int
    quantity: int = 1
    variant_info: Optional[str] = None

class OrderItemOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    category_name: Optional[str] = None
    quantity: int
    unit_price: float
    variant_info: Optional[str]
    is_prepared: bool
    model_config = {"from_attributes": True}

class OrderCreate(BaseModel):
    customer_id: Optional[int] = None
    table_id: Optional[int] = None
    session_id: Optional[int] = None
    notes: Optional[str] = None
    items: List[OrderItemCreate] = []

class OrderPaymentOut(BaseModel):
    id: int
    order_id: int
    method: str
    amount: float
    paid_at: datetime
    model_config = {"from_attributes": True}

class OrderOut(BaseModel):
    id: int
    order_number: str
    session_id: Optional[int]
    table_id: Optional[int]
    customer_id: Optional[int] = None
    cashier_id: Optional[int]
    cashier_name: Optional[str] = None
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    customer_email: Optional[str] = None
    status: str
    is_self_order: bool
    notes: Optional[str]
    created_at: datetime
    paid_at: Optional[datetime]
    items: List[OrderItemOut] = []
    payment: Optional[OrderPaymentOut] = None
    model_config = {"from_attributes": True}


# Payment
class PaymentCreate(BaseModel):
    order_id: int
    method: str
    amount: float

class PaymentOut(BaseModel):
    id: int
    order_id: int
    method: str
    amount: float
    paid_at: datetime
    model_config = {"from_attributes": True}

class ReceiptEmailRequest(BaseModel):
    email: EmailStr

class ReceiptEmailResponse(BaseModel):
    message: str
    email: EmailStr


# KDS
class KDSTicketOut(BaseModel):
    id: int
    order_id: int
    status: str
    sent_at: datetime
    completed_at: Optional[datetime]
    order: OrderOut
    model_config = {"from_attributes": True}


# Self order
class SelfOrderCreate(BaseModel):
    token: str
    customer_name: str
    customer_phone: Optional[str] = None
    customer_email: Optional[EmailStr] = None
    items: List[OrderItemCreate]
    notes: Optional[str] = None

class SelfOrderTableTokenCreate(BaseModel):
    table_id: int
    session_id: Optional[int] = None

class SelfOrderTableTokenOut(BaseModel):
    id: int
    token: str
    table_id: int
    session_id: int
    is_used: bool
    created_at: datetime
    order_url: str

class SelfOrderQrOut(BaseModel):
    token: str
    order_url: str
    qr_base64: str

class SelfOrderMenuOut(BaseModel):
    token: str
    session_id: int
    table: TableOut
    categories: List[CategoryOut]
    products: List[ProductOut]

class SelfOrderStatusOut(BaseModel):
    order_id: int
    order_number: str
    table_number: str
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    customer_email: Optional[str] = None
    status: str
    notes: Optional[str] = None
    created_at: datetime
    paid_at: Optional[datetime] = None
    payment_method: Optional[str] = None
    amount_paid: Optional[float] = None
    items: List[OrderItemOut] = []
