from sqlalchemy import Column, Integer, String, Float, Boolean, ForeignKey, DateTime, Text, Enum as SAEnum
from sqlalchemy.orm import relationship
from datetime import datetime
import enum
from app.db.base import Base


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    name = Column(String(100))
    email = Column(String(150), unique=True, index=True)
    hashed_password = Column(String(255))
    role = Column(String(50), default="cashier")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    sessions = relationship("POSSession", back_populates="user")
    orders = relationship("Order", back_populates="cashier")
    password_reset_otps = relationship("PasswordResetOTP", back_populates="user", cascade="all, delete-orphan")


class Customer(Base):
    __tablename__ = "customers"
    id = Column(Integer, primary_key=True)
    name = Column(String(120))
    email = Column(String(150), nullable=True, unique=True)
    phone = Column(String(30), nullable=True, unique=True)
    notes = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    bookings = relationship("Booking", back_populates="customer")
    orders = relationship("Order", back_populates="customer")


class StoreSetting(Base):
    __tablename__ = "store_settings"
    id = Column(Integer, primary_key=True)
    store_name = Column(String(120), default="Odoo Cafe")
    welcome_message = Column(Text, default="Browse the menu and place your order directly.")
    footer_text = Column(String(160), default="Powered by Odoo")
    primary_note = Column(String(160), nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class Category(Base):
    __tablename__ = "categories"
    id = Column(Integer, primary_key=True)
    name = Column(String(100))
    send_to_kitchen = Column(Boolean, default=True)
    products = relationship("Product", back_populates="category")


class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True)
    name = Column(String(200))
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    image_url = Column(Text, nullable=True)
    price = Column(Float)
    unit = Column(String(50), default="pcs")
    tax_percent = Column(Float, default=0.0)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    category = relationship("Category", back_populates="products")
    variants = relationship("ProductVariant", back_populates="product", cascade="all, delete-orphan")


class ProductVariant(Base):
    __tablename__ = "product_variants"
    id = Column(Integer, primary_key=True)
    product_id = Column(Integer, ForeignKey("products.id"))
    attribute = Column(String(100))
    value = Column(String(100))
    extra_price = Column(Float, default=0.0)
    product = relationship("Product", back_populates="variants")


class Floor(Base):
    __tablename__ = "floors"
    id = Column(Integer, primary_key=True)
    name = Column(String(100))
    tables = relationship("RestaurantTable", back_populates="floor", cascade="all, delete-orphan")


class RestaurantTable(Base):
    __tablename__ = "restaurant_tables"
    id = Column(Integer, primary_key=True)
    floor_id = Column(Integer, ForeignKey("floors.id"))
    table_number = Column(String(20))
    seats = Column(Integer, default=4)
    is_active = Column(Boolean, default=True)
    status = Column(String(20), default="free")  # free, occupied, reserved
    floor = relationship("Floor", back_populates="tables")
    orders = relationship("Order", back_populates="table")
    self_order_tokens = relationship("SelfOrderToken", back_populates="table", cascade="all, delete-orphan")
    bookings = relationship("Booking", back_populates="table")


class PaymentMethod(Base):
    __tablename__ = "payment_methods"
    id = Column(Integer, primary_key=True)
    name = Column(String(100))
    type = Column(String(50))  # cash, digital, upi
    is_enabled = Column(Boolean, default=True)
    upi_id = Column(String(200), nullable=True)


class POSSession(Base):
    __tablename__ = "pos_sessions"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    opened_at = Column(DateTime, default=datetime.utcnow)
    closed_at = Column(DateTime, nullable=True)
    is_open = Column(Boolean, default=True)
    closing_sale_amount = Column(Float, default=0.0)
    user = relationship("User", back_populates="sessions")
    orders = relationship("Order", back_populates="session")
    self_order_tokens = relationship("SelfOrderToken", back_populates="session")


class Order(Base):
    __tablename__ = "orders"
    id = Column(Integer, primary_key=True)
    order_number = Column(String(50), unique=True)
    session_id = Column(Integer, ForeignKey("pos_sessions.id"), nullable=True)
    table_id = Column(Integer, ForeignKey("restaurant_tables.id"), nullable=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    cashier_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    customer_name = Column(String(120), nullable=True)
    customer_phone = Column(String(30), nullable=True)
    customer_email = Column(String(150), nullable=True)
    status = Column(String(50), default="open")  # open, sent_to_kitchen, paid, cancelled
    is_self_order = Column(Boolean, default=False)
    self_order_token = Column(String(100), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    paid_at = Column(DateTime, nullable=True)
    session = relationship("POSSession", back_populates="orders")
    table = relationship("RestaurantTable", back_populates="orders")
    customer = relationship("Customer", back_populates="orders")
    cashier = relationship("User", back_populates="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    payment = relationship("Payment", back_populates="order", uselist=False)
    kds_ticket = relationship("KDSTicket", back_populates="order", uselist=False)

    @property
    def cashier_name(self):
        return self.cashier.name if self.cashier else None


class OrderItem(Base):
    __tablename__ = "order_items"
    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("orders.id"))
    product_id = Column(Integer, ForeignKey("products.id"))
    product_name = Column(String(200))
    quantity = Column(Integer, default=1)
    unit_price = Column(Float)
    variant_info = Column(String(200), nullable=True)
    is_prepared = Column(Boolean, default=False)
    order = relationship("Order", back_populates="items")
    product = relationship("Product")

    @property
    def category_name(self):
        if self.product and self.product.category:
            return self.product.category.name
        return None


class Payment(Base):
    __tablename__ = "payments"
    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("orders.id"), unique=True)
    method = Column(String(50))  # cash, digital, upi
    amount = Column(Float)
    paid_at = Column(DateTime, default=datetime.utcnow)
    order = relationship("Order", back_populates="payment")


class KDSTicket(Base):
    __tablename__ = "kds_tickets"
    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("orders.id"), unique=True)
    status = Column(String(50), default="to_cook")  # to_cook, preparing, completed
    sent_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)
    order = relationship("Order", back_populates="kds_ticket")


class SelfOrderToken(Base):
    __tablename__ = "self_order_tokens"
    id = Column(Integer, primary_key=True)
    token = Column(String(100), unique=True)
    table_id = Column(Integer, ForeignKey("restaurant_tables.id"))
    session_id = Column(Integer, ForeignKey("pos_sessions.id"))
    is_used = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    table = relationship("RestaurantTable", back_populates="self_order_tokens")
    session = relationship("POSSession", back_populates="self_order_tokens")


class PasswordResetOTP(Base):
    __tablename__ = "password_reset_otps"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    otp_code = Column(String(6), nullable=False)
    expires_at = Column(DateTime, nullable=False)
    is_used = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    user = relationship("User", back_populates="password_reset_otps")


class Booking(Base):
    __tablename__ = "bookings"
    id = Column(Integer, primary_key=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    table_id = Column(Integer, ForeignKey("restaurant_tables.id"), nullable=True)
    guest_name = Column(String(120))
    guest_phone = Column(String(30), nullable=True)
    guest_email = Column(String(150), nullable=True)
    party_size = Column(Integer, default=2)
    booking_time = Column(DateTime)
    status = Column(String(30), default="reserved")  # reserved, seated, completed, cancelled
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    customer = relationship("Customer", back_populates="bookings")
    table = relationship("RestaurantTable", back_populates="bookings")
