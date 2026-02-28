from app.utils.cache import cache

async def check_login_limit(username: str, ip: str) -> bool:
    """
    Check if login attempts for username or IP exceed the limit (5).
    Returns False if limit exceeded, True otherwise.
    """
    count_user = await cache.get(f"login_attempts:{username}")
    count_ip = await cache.get(f"login_attempts:{ip}")
    
    if (count_user and int(count_user) >= 5) or (count_ip and int(count_ip) >= 5):
        return False
    return True

async def increment_login_attempts(username: str, ip: str):
    """
    Increment login attempts for username and IP, setting 10-minute TTL.
    """
    for key in [f"login_attempts:{username}", f"login_attempts:{ip}"]:
        # Increment the counter
        # Since RedisCache wrapper doesn't expose incr directly, access the underlying redis client
        current = await cache.redis.incr(key)
        
        # If it's the first attempt (or key expired), set TTL
        # Requirement: "set 10-min TTL". Usually means sliding window or fixed window.
        # If we interpret strictly "set 10-min TTL", we should set/reset TTL on every increment?
        # Or only on creation?
        # A common pattern for simple rate limiting is:
        # INCR key
        # EXPIRE key 600 (if we want to extend the ban/window on every attempt)
        # OR
        # INCR key
        # IF current == 1: EXPIRE key 600 (fixed window starting from first attempt)
        
        # Given "Increment count, set 10-min TTL", I'll assume extending/refreshing TTL makes sense for security (persisting the ban if they keep trying).
        await cache.redis.expire(key, 600)

async def clear_login_attempts(username: str, ip: str):
    """
    Clear login attempts for username and IP.
    """
    await cache.delete(f"login_attempts:{username}")
    await cache.delete(f"login_attempts:{ip}")
