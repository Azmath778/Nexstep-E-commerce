from django.contrib import admin
from .models import Product, Cart, CartItem, Order, OrderItem


# Prevent duplicate model registrations
for model in (Product, Cart, CartItem, Order, OrderItem):
    if admin.site.is_registered(model):
        admin.site.unregister(model)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "id", "name", "category", "price", "stock", "is_active"
    )
    list_filter = ("category", "is_active")
    search_fields = ("id", "name")
    list_editable = ("stock", "is_active")


class CartItemInline(admin.TabularInline):
    model = CartItem
    extra = 0


@admin.register(Cart)
class CartAdmin(admin.ModelAdmin):
    list_display = ("id", "session_key", "created_at", "updated_at")
    inlines = [CartItemInline]


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = (
        "product",
        "product_id_snapshot",
        "product_name",
        "unit_price",
        "quantity",
        "selected_size",
        "selected_colour",
    )


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "customer_name",
        "phone",
        "total",
        "status",
        "payment_method",
        "payment_status",
        "created_at",
    )

    list_filter = (
        "status",
        "payment_method",
        "payment_status",
        "created_at",
    )

    search_fields = ("customer_name", "phone", "email")

    readonly_fields = (
        "subtotal",
        "shipping_fee",
        "total",
        "created_at",
        "updated_at",
    )

    inlines = [OrderItemInline]