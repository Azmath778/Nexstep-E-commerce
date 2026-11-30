from django.urls import path
from . import checkout_views, views

app_name = "store"

urlpatterns = [
    path("", views.home, name="home"),

    path(
        "product/<slug:slug>/",
        views.product_detail,
        name="product_detail",
    ),

    path(
        "style-studio/",
        views.style_studio,
        name="style_studio",
    ),

    path("cart/state/", views.cart_state, name="cart_state"),
    path("cart/add/", views.cart_add, name="cart_add"),
    path("cart/update/", views.cart_update, name="cart_update"),
    path("cart/remove/", views.cart_remove, name="cart_remove"),

    path("checkout/", checkout_views.checkout, name="checkout"),
    path(
        "checkout/place-order/",
        checkout_views.place_order,
        name="place_order",
    ),
    path(
        "order/success/<int:order_id>/",
        checkout_views.order_success,
        name="order_success",
    ),
]