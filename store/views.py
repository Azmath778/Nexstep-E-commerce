import json

from django.db import transaction
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, render
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from .models import Product, Cart, CartItem


# --------------------------------------------------
# LOOKBOOK DATA
# --------------------------------------------------

MODEL_LOOKS = [
    {
        "title": "The city uniform",
        "subtitle": "Relaxed layers / 01",
        "category": "clothing",
        "image_url": "https://images.pexels.com/photos/9982923/pexels-photo-9982923.jpeg?auto=compress&cs=tinysrgb&w=1800&q=90",
        "photo_url": "https://www.pexels.com/photo/a-stylish-man-wearing-his-hoodie-9982923/",
        "alt": "Streetwear model wearing a black hoodie and relaxed trousers",
        "credit": "Malcolm Garret",
    },
    {
        "title": "Neutral form",
        "subtitle": "Tailored street / 02",
        "category": "clothing",
        "image_url": "https://images.pexels.com/photos/16678428/pexels-photo-16678428.jpeg?auto=compress&cs=tinysrgb&w=1800&q=90",
        "photo_url": "https://www.pexels.com/photo/woman-posing-in-a-beige-jacket-on-a-windy-street-16678428/",
        "alt": "Fashion model wearing a beige tailored outfit on a city street",
        "credit": "Vika Glitter",
    },
    {
        "title": "After hours",
        "subtitle": "Street layers / 03",
        "category": "clothing",
        "image_url": "https://images.pexels.com/photos/17117350/pexels-photo-17117350.jpeg?auto=compress&cs=tinysrgb&w=1800&q=90",
        "photo_url": "https://www.pexels.com/photo/fashion-model-on-street-17117350/",
        "alt": "Model in dark streetwear standing in an urban setting",
        "credit": "Gists And Thrills Studios",
    },
]


# --------------------------------------------------
# HOME PAGE
# --------------------------------------------------

@ensure_csrf_cookie
def home(request):
    products = Product.objects.filter(
        is_active=True
    ).order_by("sort_order", "name")

    return render(
        request,
        "store/home.html",
        {
            "products": products,
            "model_looks": MODEL_LOOKS,
        },
    )


# --------------------------------------------------
# PRODUCT DETAILS PAGE
# --------------------------------------------------

@ensure_csrf_cookie
def product_detail(request, slug):
    product = get_object_or_404(
        Product,
        slug=slug,
        is_active=True,
    )

    related_products = (
        Product.objects.filter(
            is_active=True,
            category=product.category,
        )
        .exclude(pk=product.pk)
        .order_by("sort_order", "name")[:4]
    )

    return render(
        request,
        "store/product_detail.html",
        {
            "product": product,
            "related_products": related_products,
            "model_looks": MODEL_LOOKS,
        },
    )


# --------------------------------------------------
# CART SESSION
# --------------------------------------------------

def get_session_cart(request):
    """Get or create the cart associated with this browser session."""

    if not request.session.session_key:
        request.session.create()

    cart, created = Cart.objects.get_or_create(
        session_key=request.session.session_key
    )

    return cart


# --------------------------------------------------
# READ JSON REQUEST DATA
# --------------------------------------------------

def read_json(request):
    try:
        data = json.loads(request.body.decode("utf-8"))

        if isinstance(data, dict):
            return data

        return None

    except (json.JSONDecodeError, UnicodeDecodeError):
        return None


# --------------------------------------------------
# CART RESPONSE
# --------------------------------------------------

def cart_response(cart):
    items = []
    subtotal = 0
    item_count = 0

    cart_items = cart.items.select_related("product").all()

    for cart_item in cart_items:
        product = cart_item.product

        line_total = product.price * cart_item.quantity

        items.append({
            "cart_item_id": cart_item.pk,
            "product_id": product.pk,
            "name": product.name,
            "price": product.price,
            "image": product.image_url,
            "type": product.type,
            "category": product.category,
            "description": product.description,
            "size": cart_item.selected_size,
            "colour": cart_item.selected_colour,
            "quantity": cart_item.quantity,
            "line_total": line_total,
        })

        subtotal += line_total
        item_count += cart_item.quantity

    return {
        "ok": True,
        "items": items,
        "subtotal": subtotal,
        "item_count": item_count,
    }


# --------------------------------------------------
# GET CART
# --------------------------------------------------

@require_GET
def cart_state(request):
    cart = get_session_cart(request)

    return JsonResponse(cart_response(cart))


# --------------------------------------------------
# ADD PRODUCT TO CART
# --------------------------------------------------

@require_POST
@transaction.atomic
def cart_add(request):
    data = read_json(request)

    if data is None:
        return JsonResponse(
            {"ok": False, "error": "Invalid request data."},
            status=400,
        )

    product_id = str(data.get("product_id", "")).strip()

    # Lock the cart first, matching checkout's locking order.
    cart = get_session_cart(request)

    cart = Cart.objects.select_for_update().get(
        pk=cart.pk
    )

    # Lock the product only after locking the cart.
    product = (
        Product.objects.select_for_update()
        .filter(pk=product_id, is_active=True)
        .first()
    )

    if product is None:
        return JsonResponse(
            {
                "ok": False,
                "error": "This product is no longer available.",
            },
            status=404,
        )

    if product.stock < 1:
        return JsonResponse(
            {
                "ok": False,
                "error": "This product is currently out of stock.",
            },
            status=409,
        )

    valid_sizes = [
        str(value) for value in (product.sizes or [])
    ]

    valid_colours = [
        str(
            value.get("name", "")
            if isinstance(value, dict)
            else value
        )
        for value in (product.colours or [])
    ]

    if not valid_sizes:
        valid_sizes = ["One size"]

    if not valid_colours:
        valid_colours = ["Colour as pictured"]

    selected_size = str(
        data.get("size", valid_sizes[0])
    ).strip()

    selected_colour = str(
        data.get("colour", valid_colours[0])
    ).strip()

    if selected_size not in valid_sizes:
        return JsonResponse(
            {
                "ok": False,
                "error": "Please select a valid size.",
            },
            status=400,
        )

    if selected_colour not in valid_colours:
        return JsonResponse(
            {
                "ok": False,
                "error": "Please select a valid colour.",
            },
            status=400,
        )

    item = (
        CartItem.objects.select_for_update()
        .filter(
            cart=cart,
            product=product,
            selected_size=selected_size,
            selected_colour=selected_colour,
        )
        .first()
    )

    current_quantity = item.quantity if item else 0

    if current_quantity + 1 > product.stock:
        return JsonResponse(
            {
                "ok": False,
                "error": "There isn't enough stock for another item.",
            },
            status=409,
        )

    if item:
        item.quantity += 1
        item.save(
            update_fields=["quantity", "updated_at"]
        )
    else:
        CartItem.objects.create(
            cart=cart,
            product=product,
            selected_size=selected_size,
            selected_colour=selected_colour,
            quantity=1,
        )

    return JsonResponse(cart_response(cart))


# --------------------------------------------------
# UPDATE CART QUANTITY
# --------------------------------------------------

@require_POST
@transaction.atomic
def cart_update(request):
    data = read_json(request)

    if data is None:
        return JsonResponse(
            {"ok": False, "error": "Invalid request data."},
            status=400,
        )

    raw_item_id = data.get("item_id")
    raw_quantity = data.get("quantity")

    # Reject booleans and decimal values.
    if (
        isinstance(raw_item_id, (bool, float))
        or isinstance(raw_quantity, (bool, float))
    ):
        return JsonResponse(
            {"ok": False, "error": "Invalid cart item or quantity."},
            status=400,
        )

    try:
        item_id = int(raw_item_id)
        quantity = int(raw_quantity)
    except (TypeError, ValueError):
        return JsonResponse(
            {"ok": False, "error": "Invalid cart item or quantity."},
            status=400,
        )

    if item_id < 1 or quantity < 0 or quantity > 99:
        return JsonResponse(
            {"ok": False, "error": "Invalid item or quantity."},
            status=400,
        )

    # Lock the cart first.
    cart = get_session_cart(request)
    cart = Cart.objects.select_for_update().get(pk=cart.pk)

    # Only access items belonging to this customer's cart.
    item = (
        CartItem.objects.select_for_update()
        .filter(pk=item_id, cart=cart)
        .first()
    )

    if item is None:
        return JsonResponse(
            {"ok": False, "error": "Cart item not found."},
            status=404,
        )

    if quantity == 0:
        item.delete()
    else:
        product = Product.objects.select_for_update().filter(
            pk=item.product_id,
            is_active=True,
        ).first()

        if product is None:
            return JsonResponse(
                {"ok": False, "error": "This product is no longer available."},
                status=409,
            )

        if quantity > product.stock:
            return JsonResponse(
                {
                    "ok": False,
                    "error": "The requested quantity exceeds available stock.",
                },
                status=409,
            )

        item.quantity = quantity
        item.save(update_fields=["quantity", "updated_at"])

    return JsonResponse(cart_response(cart))

# --------------------------------------------------
# REMOVE PRODUCT FROM CART
# --------------------------------------------------

@require_POST
@transaction.atomic
def cart_remove(request):
    data = read_json(request)

    if data is None:
        return JsonResponse(
            {"ok": False, "error": "Invalid request data."},
            status=400,
        )

    raw_item_id = data.get("item_id")

    if isinstance(raw_item_id, (bool, float)):
        return JsonResponse(
            {"ok": False, "error": "Invalid cart item."},
            status=400,
        )

    try:
        item_id = int(raw_item_id)
    except (TypeError, ValueError):
        return JsonResponse(
            {"ok": False, "error": "Invalid cart item."},
            status=400,
        )

    if item_id < 1:
        return JsonResponse(
            {"ok": False, "error": "Invalid cart item."},
            status=400,
        )

    # Lock the cart before modifying its items.
    cart = get_session_cart(request)
    cart = Cart.objects.select_for_update().get(pk=cart.pk)

    item = (
        CartItem.objects.select_for_update()
        .filter(pk=item_id, cart=cart)
        .first()
    )

    if item is None:
        return JsonResponse(
            {"ok": False, "error": "Cart item not found."},
            status=404,
        )

    item.delete()

    return JsonResponse(cart_response(cart))
# --------------------------------------------------
# NEXSTEP STYLE STUDIO
# --------------------------------------------------

@ensure_csrf_cookie
def style_studio(request):
    studio_products = (
        Product.objects.filter(
            is_active=True,
            stock__gt=0,
        )
        .order_by("sort_order", "name")[:36]
    )

    return render(
        request,
        "store/style_studio.html",
        {
            "studio_products": studio_products,
        },
    )