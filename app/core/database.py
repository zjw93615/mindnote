import asyncio
import logging
from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlmodel import SQLModel

from app.core.config import settings

# Import models to register them with SQLModel metadata
# This is important for init_db to work correctly
# We import them inside the file but not used directly here except for metadata
from app.models.user import User
from app.models.note import Note

logger = logging.getLogger(__name__)

# Ensure DATABASE_URL is a string
database_url = str(settings.DATABASE_URL)

engine = create_async_engine(
    database_url,
    echo=False,  # Set to True for debugging SQL queries
    future=True,
    pool_pre_ping=True,
)

async_session_maker = sessionmaker(
    engine, class_=AsyncSession, expire_on_commit=False
)


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    async with async_session_maker() as session:
        yield session


async def init_db() -> None:
    """
    Initialize the database with a retry mechanism.
    Max 3 retries, timeout <= 3s (interpreted as wait time between retries).
    """
    max_retries = 3
    retry_wait = 1.0  # seconds

    for attempt in range(1, max_retries + 1):
        try:
            logger.info(f"Initializing database (Attempt {attempt}/{max_retries})...")
            async with engine.begin() as conn:
                # await conn.run_sync(SQLModel.metadata.drop_all) # Uncomment to reset db
                await conn.run_sync(SQLModel.metadata.create_all)
            logger.info("Database initialized successfully.")
            return
        except Exception as e:
            logger.error(f"Database initialization failed: {e}")
            if attempt < max_retries:
                logger.info(f"Retrying in {retry_wait} seconds...")
                await asyncio.sleep(retry_wait)
            else:
                logger.error("Max retries reached. Database initialization failed.")
                raise e
