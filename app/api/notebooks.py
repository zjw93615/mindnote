import json
from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select, func

from app.api.deps import get_current_user, get_session
from app.models.note import Note
from app.models.user import User
from app.schemas.note import NoteCreate, NoteRead, NoteUpdate, NoteList
from app.schemas.response import ResponseModel
from app.utils.cache import cache

router = APIRouter()

CACHE_EXPIRE_SECONDS = 600  # 10 minutes


@router.post("/", response_model=ResponseModel[NoteRead], status_code=status.HTTP_201_CREATED)
async def create_note(
    note_in: NoteCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> ResponseModel[NoteRead]:
    """
    Create a new note.
    """
    note = Note(
        title=note_in.title,
        content=note_in.content,
        user_id=current_user.id,
        version=1,
        is_deleted=False,
    )
    session.add(note)
    await session.commit()
    await session.refresh(note)
    note_read = NoteRead.model_validate(note)
    return ResponseModel(code=201, message="Note created successfully", data=note_read)


@router.get("/", response_model=ResponseModel[NoteList])
async def read_notes(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    show_deleted: bool = False,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> ResponseModel[NoteList]:
    """
    List current user's notes.
    """
    skip = (page - 1) * page_size
    
    # Base query
    query = select(Note).where(Note.user_id == current_user.id)
    if not show_deleted:
        query = query.where(Note.is_deleted == False)
    
    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    result = await session.execute(count_query)
    total = result.scalar_one()
    
    # Pagination
    query = query.offset(skip).limit(page_size)
    result = await session.execute(query)
    notes = result.scalars().all()
    
    notes_read = [NoteRead.model_validate(note) for note in notes]
    return ResponseModel(
        code=200, 
        message="Notes retrieved successfully", 
        data=NoteList(total=total, items=notes_read)
    )


@router.get("/{note_id}", response_model=ResponseModel[NoteRead])
async def read_note(
    note_id: int,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> ResponseModel[NoteRead]:
    """
    Get a specific note by ID.
    Try cache first, then DB.
    """
    cache_key = f"note:{current_user.id}:{note_id}"
    cached_note = await cache.get(cache_key)

    if cached_note:
        try:
            note_data = json.loads(cached_note)
            note_read = NoteRead(**note_data)
            return ResponseModel(code=200, message="Note retrieved successfully", data=note_read)
        except (json.JSONDecodeError, KeyError):
            # If cache is corrupted, proceed to DB
            pass

    # DB lookup
    query = select(Note).where(Note.id == note_id)
    result = await session.execute(query)
    note = result.scalars().first()

    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    if note.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this note")
        
    if note.is_deleted:
        raise HTTPException(status_code=404, detail="Note not found (deleted)")

    # Set cache
    note_read = NoteRead.model_validate(note)
    await cache.set(cache_key, note_read.model_dump_json(), expire=CACHE_EXPIRE_SECONDS)

    return ResponseModel(code=200, message="Note retrieved successfully", data=note_read)


@router.put("/{note_id}", response_model=ResponseModel[NoteRead])
async def update_note(
    note_id: int,
    note_in: NoteUpdate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> ResponseModel[NoteRead]:
    """
    Update a note with optimistic locking.
    Invalidate cache.
    """
    query = select(Note).where(Note.id == note_id)
    result = await session.execute(query)
    note = result.scalars().first()

    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    if note.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to update this note")
        
    if note.is_deleted:
        raise HTTPException(status_code=404, detail="Note not found (deleted)")

    # Optimistic locking check
    if note.version != note_in.version:
        raise HTTPException(status_code=409, detail="Conflict: Note has been modified by another request")

    update_data = note_in.model_dump(exclude_unset=True, exclude={"version"})
    for key, value in update_data.items():
        setattr(note, key, value)
    
    note.version += 1
    note.updated_at = datetime.utcnow()
    
    session.add(note)
    await session.commit()
    await session.refresh(note)

    # Invalidate cache
    cache_key = f"note:{current_user.id}:{note_id}"
    await cache.delete(cache_key)
    
    note_read = NoteRead.model_validate(note)
    return ResponseModel(code=200, message="Note updated successfully", data=note_read)


@router.delete("/{note_id}", response_model=ResponseModel[None])
async def delete_note(
    note_id: int,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> ResponseModel[None]:
    """
    Soft delete a note.
    Invalidate cache.
    """
    query = select(Note).where(Note.id == note_id)
    result = await session.execute(query)
    note = result.scalars().first()

    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    if note.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this note")
        
    if note.is_deleted:
        raise HTTPException(status_code=404, detail="Note not found (already deleted)")

    note.is_deleted = True
    note.updated_at = datetime.utcnow()
    
    session.add(note)
    await session.commit()

    # Invalidate cache
    cache_key = f"note:{current_user.id}:{note_id}"
    await cache.delete(cache_key)

    return ResponseModel(code=200, message="Note deleted successfully", data=None)
