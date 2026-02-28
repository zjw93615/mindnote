from datetime import datetime
from typing import Optional, List

from pydantic import BaseModel, Field, ConfigDict, alias_generators


class BaseSchema(BaseModel):
    model_config = ConfigDict(
        alias_generator=alias_generators.to_camel,
        populate_by_name=True,
        from_attributes=True
    )


class NoteBase(BaseSchema):
    title: str = Field(min_length=1, max_length=100)
    content: str


class NoteCreate(NoteBase):
    pass


class NoteUpdate(BaseSchema):
    title: Optional[str] = Field(default=None, min_length=1, max_length=100)
    content: Optional[str] = None
    version: int


class NoteRead(NoteBase):
    id: int
    user_id: int
    version: int
    is_deleted: bool
    created_at: datetime
    updated_at: datetime


class NoteList(BaseSchema):
    total: int
    items: List[NoteRead]
