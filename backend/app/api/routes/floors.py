from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.db.base import get_db
from app.models import Floor, RestaurantTable
from app.schemas import BulkTableStatusUpdate, FloorCreate, FloorOut, TableCreate, TableOut
from app.core.security import get_current_user

router = APIRouter()

@router.get("", response_model=List[FloorOut])
def list_floors(db: Session = Depends(get_db)):
    return db.query(Floor).all()

@router.post("", response_model=FloorOut)
def create_floor(data: FloorCreate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    f = Floor(**data.model_dump())
    db.add(f); db.commit(); db.refresh(f)
    return f

@router.put("/{floor_id}", response_model=FloorOut)
def update_floor(floor_id: int, data: FloorCreate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    floor = db.query(Floor).filter(Floor.id == floor_id).first()
    if not floor: raise HTTPException(404, "Not found")
    floor.name = data.name
    db.commit(); db.refresh(floor)
    return floor

@router.post("/{floor_id}/duplicate", response_model=FloorOut)
def duplicate_floor(floor_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    floor = db.query(Floor).filter(Floor.id == floor_id).first()
    if not floor: raise HTTPException(404, "Not found")
    duplicate = Floor(name=f"{floor.name} Copy")
    db.add(duplicate); db.flush()
    for table in floor.tables:
        db.add(RestaurantTable(
            floor_id=duplicate.id,
            table_number=f"{table.table_number}-copy",
            seats=table.seats,
            is_active=table.is_active,
            status="free",
        ))
    db.commit(); db.refresh(duplicate)
    return duplicate

@router.delete("/{floor_id}")
def delete_floor(floor_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    f = db.query(Floor).filter(Floor.id == floor_id).first()
    if not f: raise HTTPException(404, "Not found")
    db.delete(f); db.commit()
    return {"ok": True}

@router.post("/{floor_id}/tables", response_model=TableOut)
def add_table(floor_id: int, data: TableCreate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    floor = db.query(Floor).filter(Floor.id == floor_id).first()
    if not floor: raise HTTPException(404, "Floor not found")
    t = RestaurantTable(floor_id=floor_id, **data.model_dump())
    db.add(t); db.commit(); db.refresh(t)
    return t

@router.put("/tables/{table_id}/status")
def update_table_status(table_id: int, status: str, db: Session = Depends(get_db)):
    t = db.query(RestaurantTable).filter(RestaurantTable.id == table_id).first()
    if not t: raise HTTPException(404, "Not found")
    t.status = status; db.commit()
    return {"ok": True}

@router.put("/tables/bulk-status")
def bulk_update_table_status(data: BulkTableStatusUpdate, db: Session = Depends(get_db), _=Depends(get_current_user)):
    tables = db.query(RestaurantTable).filter(RestaurantTable.id.in_(data.table_ids)).all()
    for table in tables:
        table.status = data.status
    db.commit()
    return {"ok": True, "updated": len(tables)}

@router.delete("/tables/{table_id}")
def delete_table(table_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    t = db.query(RestaurantTable).filter(RestaurantTable.id == table_id).first()
    if not t: raise HTTPException(404, "Not found")
    db.delete(t); db.commit()
    return {"ok": True}
