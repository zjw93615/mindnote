from typing import List, Optional, Dict, Any, Union
from pydantic import BaseModel


class ChatMessagePart(BaseModel):
    type: str
    text: Optional[str] = None
    image_url: Optional[Dict[str, str]] = None

    class Config:
        extra = "allow"


class ChatMessage(BaseModel):
    role: str
    content: Optional[str] = None
    parts: Optional[List[ChatMessagePart]] = None
    id: Optional[str] = None
    name: Optional[str] = None

    class Config:
        extra = "allow"


class ChatCompletionRequest(BaseModel):
    model: Optional[str] = None
    messages: List[ChatMessage]
    temperature: Optional[float] = 0.7
    top_p: Optional[float] = 1.0
    n: Optional[int] = 1
    stream: Optional[bool] = False
    stop: Optional[Union[str, List[str]]] = None
    max_tokens: Optional[int] = None
    presence_penalty: Optional[float] = 0.0
    frequency_penalty: Optional[float] = 0.0
    logit_bias: Optional[Dict[str, float]] = None
    user: Optional[str] = None

    # Additional fields from Plate AI
    ctx: Optional[Dict[str, Any]] = None
    id: Optional[str] = None
    trigger: Optional[str] = None

    class Config:
        extra = "allow"
