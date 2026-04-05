from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.db.base import get_db
from app.models import Product, ProductVariant, Category
from app.schemas import ProductCreate, ProductOut, CategoryCreate, CategoryOut
from app.core.security import get_current_user

router = APIRouter()

@router.get("/categories", response_model=List[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return db.query(Category).all()

@router.post("/categories", response_model=CategoryOut)
def create_category(data: CategoryCreate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    cat = Category(**data.model_dump())
    db.add(cat); db.commit(); db.refresh(cat)
    return cat

@router.get("", response_model=List[ProductOut])
def list_products(include_inactive: bool = False, db: Session = Depends(get_db)):
    query = db.query(Product)
    if not include_inactive:
        query = query.filter(Product.is_active == True)
    return query.all()

@router.get("/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db)):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p: raise HTTPException(404, "Product not found")
    return p

@router.post("", response_model=ProductOut)
def create_product(data: ProductCreate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    variants = data.variants
    product_data = data.model_dump(exclude={"variants"})
    p = Product(**product_data)
    db.add(p); db.flush()
    for v in variants:
        db.add(ProductVariant(product_id=p.id, **v.model_dump()))
    db.commit(); db.refresh(p)
    return p

@router.put("/{product_id}", response_model=ProductOut)
def update_product(product_id: int, data: ProductCreate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p: raise HTTPException(404, "Not found")
    for k, v in data.model_dump(exclude={"variants"}).items():
        setattr(p, k, v)
    db.query(ProductVariant).filter(ProductVariant.product_id == p.id).delete()
    for v in data.variants:
        db.add(ProductVariant(product_id=p.id, **v.model_dump()))
    db.commit(); db.refresh(p)
    return p

@router.delete("/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p: raise HTTPException(404, "Not found")
    p.is_active = False; db.commit()
    return {"ok": True}


@router.put("/{product_id}/availability", response_model=ProductOut)
def update_product_availability(product_id: int, is_active: bool, db: Session = Depends(get_db), _=Depends(get_current_user)):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p: raise HTTPException(404, "Not found")
    p.is_active = is_active
    db.commit(); db.refresh(p)
    return p
