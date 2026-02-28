from fastapi import APIRouter, status
from sqlalchemy import text
from app.core.database import engine
from app.utils.cache import cache
from app.utils.storage import storage
import logging
import asyncio

router = APIRouter()
logger = logging.getLogger(__name__)

@router.get("/health", status_code=status.HTTP_200_OK)
async def health_check():
    health_status = {
        "database": "unknown",
        "redis": "unknown",
        "minio": "unknown",
    }

    # Database Check
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        health_status["database"] = "ok"
    except Exception as e:
        logger.error(f"Database health check failed: {e}")
        health_status["database"] = "error"

    # Redis Check
    try:
        # cache.redis is the async redis client
        await cache.redis.ping()
        health_status["redis"] = "ok"
    except Exception as e:
        logger.error(f"Redis health check failed: {e}")
        health_status["redis"] = "error"

    # MinIO Check
    try:
        loop = asyncio.get_running_loop()
        
        def check_minio():
            if not storage.client:
                storage.init_minio()
            return storage.client.bucket_exists(storage.bucket_name)

        # MinIO client is synchronous, run in thread pool to avoid blocking
        bucket_exists = await loop.run_in_executor(None, check_minio)
        
        if bucket_exists:
            health_status["minio"] = "ok"
        else:
            # Connected but bucket missing
            health_status["minio"] = "ok (bucket missing)"

    except Exception as e:
        logger.error(f"MinIO health check failed: {e}")
        health_status["minio"] = "error"
    
    return health_status
