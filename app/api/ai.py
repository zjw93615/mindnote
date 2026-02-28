import json
from fastapi import APIRouter, HTTPException, Depends, Body
from fastapi.responses import StreamingResponse
from typing import Any
from app.core.config import settings
from app.schemas.ai import ChatCompletionRequest
from app.core.logging import logger
from app.api.deps import get_current_user
from app.models.user import User
from app.services.ai_service import ai_service

router = APIRouter()


@router.post("/chat/completions")
async def chat_completions(
    payload: Any = Body(...), current_user: User = Depends(get_current_user)
) -> Any:
    try:
        if isinstance(payload, (bytes, bytearray)):
            payload = payload.decode("utf-8")
        if isinstance(payload, str):
            payload = json.loads(payload)
        request = ChatCompletionRequest.model_validate(payload)
    except Exception as e:
        raise HTTPException(status_code=422, detail=str(e))

    # Use settings.AI_MODEL if request.model is not provided or empty
    model = request.model or settings.AI_MODEL

    logger.info(f"AI request from user {current_user.id} with model {model}")

    # Prepare messages for OpenAI format
    openai_messages = []
    for msg in request.messages:
        content = msg.content
        # Handle Plate AI format where content might be in parts
        if not content and msg.parts:
            # Concatenate text parts
            content = "".join(
                [part.text for part in msg.parts if part.type == "text" and part.text]
            )

        if content:
            openai_messages.append({"role": msg.role, "content": content})

    # Add context to system prompt if available
    if request.ctx:
        # Extract relevant context info (e.g. selected text)
        selection_text = ""
        # You might need to parse request.ctx['children'] to find selected text based on request.ctx['selection']
        # For now, let's just append a generic instruction if context exists
        pass

    try:
        # Check if client wants streaming
        if request.stream:
            # Using text/plain for raw text streaming to be easily consumed by fetch without SSE parsing
            return StreamingResponse(
                ai_service.chat_completion_stream(
                    messages=openai_messages,
                    model=model,
                    temperature=request.temperature or 0.7,
                ),
                media_type="text/plain",
            )
        else:
            # For non-streaming requests, collect the stream
            content = ""
            async for chunk in ai_service.chat_completion_stream(
                messages=openai_messages,
                model=model,
                temperature=request.temperature or 0.7,
            ):
                content += chunk

            # Mimic OpenAI response structure for compatibility
            return {
                "id": "chatcmpl-mock",
                "object": "chat.completion",
                "created": 0,
                "model": model,
                "choices": [
                    {
                        "index": 0,
                        "message": {"role": "assistant", "content": content},
                        "finish_reason": "stop",
                    }
                ],
                "usage": {
                    "prompt_tokens": 0,
                    "completion_tokens": 0,
                    "total_tokens": 0,
                },
            }

    except Exception as e:
        logger.error(f"AI Service Error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
