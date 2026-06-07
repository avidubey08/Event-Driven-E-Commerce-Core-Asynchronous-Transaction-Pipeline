from django_redis import get_redis_connection

def clear_product_caches():
    conn = get_redis_connection("default")
    # Delete detail cache keys
    keys = conn.keys("product_detail:*")
    if keys:
        conn.delete(*keys)
    # Delete view caches
    cache_keys = conn.keys("views.decorators.cache*")
    if cache_keys:
        conn.delete(*cache_keys)
