from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    AdminOrderStatsView,
    OrderViewSet,
    CartView,
    AddToCartView,
    RemoveCartItemView,
    UpdateOrderStatusView,
)

router = DefaultRouter()
router.register(r'orders', OrderViewSet, basename="orders")

urlpatterns = [
    # Orders CRUD via DRF ViewSet
    path("", include(router.urls)),

    # Cart Routes
    path("cart/", CartView.as_view(), name="cart-detail"),
    path("cart/add/", AddToCartView.as_view(), name="cart-add"),
    path("cart/remove/<int:product_id>/", RemoveCartItemView.as_view(), name="cart-remove"),

    # Admin Order Management
    path("orders/<int:order_id>/status/", UpdateOrderStatusView.as_view(), name="order-status-update"),
    path("admin/stats/", AdminOrderStatsView.as_view(), name="admin-order-stats"),
]
