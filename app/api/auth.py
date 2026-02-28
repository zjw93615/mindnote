from datetime import timedelta
from typing import Annotated, Any

import jwt
from fastapi import APIRouter, Depends, HTTPException, status, Body, Request
from fastapi.security import OAuth2PasswordRequestForm
from jwt.exceptions import InvalidTokenError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_session
from app.models.user import User
from app.schemas.response import ResponseModel
from app.schemas.user import TokenResponse, TokenRefresh, UserCreate, UserRead
from app.utils import security, limiter

router = APIRouter()


@router.post("/login", response_model=ResponseModel[TokenResponse])
async def login(
    request: Request,
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ResponseModel[TokenResponse]:
    # Check limiter
    client_ip = request.client.host
    username = form_data.username
    
    if not await limiter.check_login_limit(username, client_ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Please try again later.",
        )

    result = await session.execute(select(User).where(User.username == form_data.username))
    user = result.scalars().first()
    if not user or not security.verify_password(form_data.password, user.password_hash):
        await limiter.increment_login_attempts(username, client_ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    
    # Clear limiter on successful login
    await limiter.clear_login_attempts(username, client_ip)

    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = security.create_access_token(
        subject=user.username, user_id=user.id, expires_delta=access_token_expires
    )
    refresh_token = await security.create_refresh_token(subject=user.username)
    
    token_response = TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        user_id=user.id,
        username=user.username,
    )
    return ResponseModel(code=200, message="Login successful", data=token_response)


@router.post("/register", response_model=ResponseModel[UserRead])
async def register(
    user_in: UserCreate,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ResponseModel[UserRead]:
    result = await session.execute(select(User).where(User.email == user_in.email))
    user = result.scalars().first()
    if user:
        raise HTTPException(
            status_code=400,
            detail="The user with this email already exists in the system.",
        )
    
    result = await session.execute(select(User).where(User.username == user_in.username))
    user = result.scalars().first()
    if user:
        raise HTTPException(
            status_code=400,
            detail="The user with this username already exists in the system.",
        )

    user = User(
        email=user_in.email,
        username=user_in.username,
        password_hash=security.get_password_hash(user_in.password),
    )
    session.add(user)
    await session.commit()
    await session.refresh(user)
    
    user_read = UserRead.model_validate(user)
    return ResponseModel(code=200, message="User created successfully", data=user_read)


@router.post("/refresh", response_model=ResponseModel[TokenResponse])
async def refresh_token(
    token_refresh: TokenRefresh,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ResponseModel[TokenResponse]:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    username = await security.verify_refresh_token(token_refresh.refresh_token)
    if not username:
        raise credentials_exception
        
    result = await session.execute(select(User).where(User.username == username))
    user = result.scalars().first()
    
    if not user:
        raise credentials_exception
    
    if not user.is_active:
         raise HTTPException(status_code=400, detail="Inactive user")

    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = security.create_access_token(
        subject=user.username, user_id=user.id, expires_delta=access_token_expires
    )
    
    # Rotate refresh token
    new_refresh_token = await security.create_refresh_token(
        subject=user.username
    )
    
    token_response = TokenResponse(
        access_token=access_token,
        refresh_token=new_refresh_token,
        token_type="bearer",
        user_id=user.id,
        username=user.username,
    )
    return ResponseModel(code=200, message="Token refreshed successfully", data=token_response)


@router.get("/me", response_model=ResponseModel[UserRead])
async def read_users_me(
    current_user: Annotated[User, Depends(get_current_user)],
) -> ResponseModel[UserRead]:
    user_read = UserRead.model_validate(current_user)
    return ResponseModel(code=200, message="User details retrieved successfully", data=user_read)
