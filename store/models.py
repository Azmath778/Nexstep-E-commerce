from django.db import models
import json


class Product(models.Model):
    """A product sold in the NEXSTEP store."""

    CATEGORY_CHOICES = [
        ("shoes", "Shoes"),
        ("clothing", "Clothing"),
        ("accessories", "Accessories"),
    ]

    IMAGE_FIT_CHOICES = [
        ("contain", "Contain"),
        ("cover", "Cover"),
    ]

    # Keep the existing catalogue IDs (for example, ns-001) so existing
    # product-card JavaScript/data attributes continue to identify products.
    id = models.CharField(primary_key=True, max_length=20)
    name = models.CharField(max_length=160)
    slug = models.SlugField(max_length=180, unique=True)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    type = models.CharField(max_length=100, blank=True)

    price = models.PositiveIntegerField()
    old_price = models.PositiveIntegerField(null=True, blank=True)
    tag = models.CharField(max_length=60, blank=True)

    image_url = models.URLField(max_length=1000, blank=True)
    image_fit = models.CharField(
        max_length=10,
        choices=IMAGE_FIT_CHOICES,
        default="cover",
    )
    description = models.TextField(blank=True)

    # Store the selectable options as JSON arrays, matching the data structure
    # already used by the current Django templates.
    colours = models.JSONField(default=list, blank=True)
    sizes = models.JSONField(default=list, blank=True)
    material = models.CharField(max_length=160, blank=True)
    fit = models.CharField(max_length=160, blank=True)
    details = models.JSONField(default=list, blank=True)

    # Stock starts at zero because actual inventory was not supplied yet.
    # Update quantities in Django admin before enabling stock-aware checkout.
    stock = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveIntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["sort_order", "name"]
        indexes = [
            models.Index(
                fields=["category", "is_active"],
                name="store_prod_cat_active_idx",
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.id})"

    @property
    def price_display(self):
        return f"{self.price:,}"

    @property
    def old_price_display(self):
        return f"{self.old_price:,}" if self.old_price is not None else ""

    @property
    def colours_json(self):
        return json.dumps(self.colours or [], separators=(",", ":"))

    @property
    def sizes_json(self):
        return json.dumps(self.sizes or [], separators=(",", ":"))
class Cart(models.Model):
    """A shopping cart belonging to a guest browser session."""

    session_key = models.CharField(max_length=40, unique=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Cart {self.pk}"


class CartItem(models.Model):
    """A product and its selected options inside a shopping cart."""

    cart = models.ForeignKey(
        Cart,
        on_delete=models.CASCADE,
        related_name="items",
    )

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="cart_items",
    )

    selected_size = models.CharField(max_length=30, blank=True)
    selected_colour = models.CharField(max_length=40, blank=True)

    quantity = models.PositiveIntegerField(default=1)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=[
                    "cart",
                    "product",
                    "selected_size",
                    "selected_colour",
                ],
                name="unique_cartitem_option",
            ),
        ]

    def __str__(self):
        return f"{self.quantity} x {self.product.name}"
class Order(models.Model):

    STATUS_CHOICES = [
        ("placed", "Placed"),
        ("processing", "Processing"),
        ("shipped", "Shipped"),
        ("delivered", "Delivered"),
        ("cancelled", "Cancelled"),
    ]

    PAYMENT_METHOD_CHOICES = [
        ("cod", "Cash on Delivery"),
    ]

    PAYMENT_STATUS_CHOICES = [
        ("pending", "Pending"),
        ("paid", "Paid"),
        ("refunded", "Refunded"),
    ]

    customer_name = models.CharField(max_length=160)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=20)

    address_line = models.TextField()
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    postal_code = models.CharField(max_length=12)

    notes = models.TextField(blank=True)

    subtotal = models.PositiveBigIntegerField(default=0)
    shipping_fee = models.PositiveIntegerField(default=0)
    total = models.PositiveBigIntegerField(default=0)

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default="placed"
    )

    payment_method = models.CharField(
        max_length=20,
        choices=PAYMENT_METHOD_CHOICES,
        default="cod"
    )

    payment_status = models.CharField(
        max_length=20,
        choices=PAYMENT_STATUS_CHOICES,
        default="pending"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Order #{self.pk}"


class OrderItem(models.Model):

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="items"
    )

    product = models.ForeignKey(
        Product,
        on_delete=models.SET_NULL,
        null=True,
        blank=True
    )

    product_id_snapshot = models.CharField(max_length=20, blank=True)
    product_name = models.CharField(max_length=160)
    unit_price = models.PositiveIntegerField()
    quantity = models.PositiveIntegerField(default=1)

    selected_size = models.CharField(max_length=30, blank=True)
    selected_colour = models.CharField(max_length=40, blank=True)

    def __str__(self):
        return f"{self.quantity} x {self.product_name}"

    @property
    def line_total(self):
        return self.unit_price * self.quantity