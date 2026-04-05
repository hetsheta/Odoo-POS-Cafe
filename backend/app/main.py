from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from app.api.routes import auth, bookings, customers, floors, kds, orders, payments, products, reports, self_order, sessions, settings
from app.db.base import Base, engine

Base.metadata.create_all(bind=engine)


def ensure_product_image_column():
    inspector = inspect(engine)
    if "products" not in inspector.get_table_names():
        return

    columns = {column["name"] for column in inspector.get_columns("products")}
    with engine.begin() as connection:
        if "image_url" not in columns:
            connection.execute(text("ALTER TABLE products ADD COLUMN image_url TEXT"))
            return

        try:
            connection.execute(text("ALTER TABLE products ALTER COLUMN image_url TYPE TEXT"))
        except Exception:
            pass


ensure_product_image_column()


def ensure_order_customer_columns():
    inspector = inspect(engine)
    if "orders" not in inspector.get_table_names():
        return

    columns = {column["name"] for column in inspector.get_columns("orders")}
    statements = []
    if "customer_id" not in columns:
        statements.append("ALTER TABLE orders ADD COLUMN customer_id INTEGER")
    if "customer_name" not in columns:
        statements.append("ALTER TABLE orders ADD COLUMN customer_name VARCHAR(120)")
    if "customer_phone" not in columns:
        statements.append("ALTER TABLE orders ADD COLUMN customer_phone VARCHAR(30)")
    if "customer_email" not in columns:
        statements.append("ALTER TABLE orders ADD COLUMN customer_email VARCHAR(150)")

    if not statements:
        return

    with engine.begin() as connection:
        for statement in statements:
            connection.execute(text(statement))


ensure_order_customer_columns()

app = FastAPI(title="Odoo POS Cafe API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/auth", tags=["auth"])
app.include_router(products.router, prefix="/products", tags=["products"])
app.include_router(orders.router, prefix="/orders", tags=["orders"])
app.include_router(payments.router, prefix="/payments", tags=["payments"])
app.include_router(floors.router, prefix="/floors", tags=["floors"])
app.include_router(sessions.router, prefix="/sessions", tags=["sessions"])
app.include_router(kds.router, prefix="/kds", tags=["kds"])
app.include_router(reports.router, prefix="/reports", tags=["reports"])
app.include_router(self_order.router, prefix="/self-order", tags=["self-order"])
app.include_router(customers.router, prefix="/customers", tags=["customers"])
app.include_router(bookings.router, prefix="/bookings", tags=["bookings"])
app.include_router(settings.router, prefix="/settings", tags=["settings"])

@app.get("/health")
def health(): return {"status": "ok"}
