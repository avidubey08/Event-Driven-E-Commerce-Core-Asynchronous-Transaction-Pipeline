from django.urls import path
from .views import CreateRazorpayOrder, VerifyRazorpayPayment, RazorpayWebhookView, RefundOrderView

urlpatterns = [
    path("razorpay/create-order/", CreateRazorpayOrder.as_view(), name="razorpay-create-order"),
    path("razorpay/verify/", VerifyRazorpayPayment.as_view(), name="razorpay-verify"),
    path("razorpay/webhook/", RazorpayWebhookView.as_view(), name="razorpay-webhook"),
    path("razorpay/refund/<int:order_id>/", RefundOrderView.as_view(), name="razorpay-refund"),
]
