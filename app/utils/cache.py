from typing import Any, Optional

import redis.asyncio as redis
from app.core.config import settings


class RedisCache:
    def __init__(self):
        self.redis = redis.from_url(
            str(settings.REDIS_URL), encoding="utf-8", decode_responses=True
        )

    async def get(self, key: str) -> Optional[str]:
        return await self.redis.get(key)

    async def set(self, key: str, value: Any, expire: int = None) -> bool:
        return await self.redis.set(key, value, ex=expire)

    async def delete(self, key: str) -> int:
        return await self.redis.delete(key)

    async def close(self):
        await self.redis.close()


cache = RedisCache()
