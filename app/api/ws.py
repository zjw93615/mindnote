import json
from typing import List, Dict, Any, Annotated
from fastapi import (
    APIRouter,
    WebSocket,
    WebSocketDisconnect,
    Depends,
    Query,
    status,
    WebSocketException,
)
from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select
import jwt
from jwt.exceptions import InvalidTokenError

from app.core.database import get_session, async_session_maker
from app.core.config import settings
from app.models.user import User
from app.models.note import Note
from app.schemas.user import TokenData

router = APIRouter()


class ConnectionManager:
    def __init__(self):
        # Store active connections per user_id
        self.active_connections: Dict[int, List[WebSocket]] = {}

    async def connect(self, user_id: int, websocket: WebSocket):
        await websocket.accept()
        if user_id not in self.active_connections:
            self.active_connections[user_id] = []
        self.active_connections[user_id].append(websocket)

    def disconnect(self, user_id: int, websocket: WebSocket):
        if user_id in self.active_connections:
            if websocket in self.active_connections[user_id]:
                self.active_connections[user_id].remove(websocket)
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]

    async def broadcast(self, user_id: int, message: dict, exclude: WebSocket = None):
        """Broadcast a message to all connected clients of a specific user."""
        if user_id in self.active_connections:
            message_str = json.dumps(message)
            for connection in self.active_connections[user_id]:
                if connection != exclude:
                    await connection.send_text(message_str)


manager = ConnectionManager()


async def get_current_user_ws(
    websocket: WebSocket,
    token: Annotated[str | None, Query()] = None,
    session: Annotated[AsyncSession, Depends(get_session)] = None,
) -> User:
    credentials_exception = WebSocketException(
        code=status.WS_1008_POLICY_VIOLATION,
        reason="Could not validate credentials",
    )

    if not token:
        raise credentials_exception

    try:
        payload = jwt.decode(
            token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM]
        )
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
        token_data = TokenData(username=username)
    except (InvalidTokenError, Exception) as e:
        print(f"WS Auth Error: {e}")  # Add debug logging
        raise credentials_exception

    # We need to get the session manually if it's not provided (which happens in WS dependency sometimes if not careful,
    # but here Depends(get_session) should work if the framework supports it for WS)
    # However, in some FastAPI versions/setups, async session management in WS might be tricky.
    # Let's assume standard dependency injection works.

    result = await session.execute(
        select(User).where(User.username == token_data.username)
    )
    user = result.scalars().first()

    if user is None:
        raise credentials_exception

    return user


@router.websocket("/notebooks/{user_id}")
async def websocket_endpoint(
    websocket: WebSocket,
    user_id: int,
    user: Annotated[User, Depends(get_current_user_ws)],
):
    await manager.connect(user_id, websocket)

    # Verify that the authenticated user matches the path parameter
    if user.id != user_id:
        # Note: Closing with policy violation might not send the reason text to all clients,
        # but it's the standard way.
        manager.disconnect(user_id, websocket)
        await websocket.close(
            code=status.WS_1008_POLICY_VIOLATION, reason="User ID mismatch"
        )
        return

    try:
        while True:
            data = await websocket.receive_text()
            try:
                message = json.loads(data)
                msg_type = message.get("type")

                if msg_type == "update":
                    # Handle notebook update
                    note_id = message.get("note_id")
                    content = message.get("content")
                    # Client sends the version they are basing their update on
                    client_version = message.get("version")

                    if not note_id:
                        await websocket.send_text(
                            json.dumps({"type": "error", "message": "Missing note_id"})
                        )
                        continue

                    async with async_session_maker() as session:
                        result = await session.execute(
                            select(Note).where(Note.id == note_id)
                        )
                        note = result.scalars().first()

                        if not note:
                            await websocket.send_text(
                                json.dumps(
                                    {"type": "error", "message": "Note not found"}
                                )
                            )
                            continue

                        if note.user_id != user_id:
                            await websocket.send_text(
                                json.dumps({"type": "error", "message": "Unauthorized"})
                            )
                            continue

                        # If version is provided, check for conflicts
                        if (
                            client_version is not None
                            and note.version != client_version
                        ):
                            await websocket.send_text(
                                json.dumps(
                                    {
                                        "type": "error",
                                        "code": "conflict",
                                        "message": "Version mismatch",
                                        "server_version": note.version,
                                        "note_id": note_id,
                                    }
                                )
                            )
                            continue

                        # Update note
                        if content is not None:
                            note.content = content

                        # Increment version
                        note.version += 1
                        note.updated_at = datetime.utcnow()

                        session.add(note)
                        await session.commit()
                        await session.refresh(note)

                        # Prepare broadcast message
                        update_msg = {
                            "type": "update",
                            "note_id": note.id,
                            "noteId": note.id,  # For frontend compatibility
                            "content": note.content,
                            "version": note.version,
                            "updated_at": note.updated_at.isoformat(),
                        }

                        # Send ack to sender (so they know the new version)
                        await websocket.send_text(json.dumps(update_msg))

                        # Broadcast to others
                        await manager.broadcast(user_id, update_msg, exclude=websocket)

                elif msg_type == "conflict_detection":
                    # Handle conflict detection
                    # This could involve checking last_modified timestamps
                    # For now, we'll just broadcast it so clients can handle it
                    await manager.broadcast(user_id, message, exclude=websocket)

                else:
                    # Unknown message type, maybe just log or ignore
                    pass

            except json.JSONDecodeError:
                # Invalid JSON
                await websocket.send_text(json.dumps({"error": "Invalid JSON format"}))

    except WebSocketDisconnect:
        manager.disconnect(user_id, websocket)
        # Optional: Broadcast a disconnect message if needed
