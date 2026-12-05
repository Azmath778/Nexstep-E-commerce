from django.db import transaction
import re
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_GET, require_POST

from .models import Cart, Product, Order, OrderItem


class CheckoutError(Exception):
    pass


def get_current_cart(request):
    if not request.session.session_key:
        request.session.create()

    return Cart.objects.filter(
        session_key=request.session.session_key
    ).first()


def checkout_context(cart, error=None):
    items = cart.items.select_related("product").all() if cart else []

    subtotal = sum(
        item.product.price * item.quantity
        for item in items
    )

    return {
        "items": items,
        "subtotal": subtotal,
        "shipping_fee": 0,
        "total": subtotal,
        "error": error,
    }


@require_GET
def checkout(request):
    cart = get_current_cart(request)

    if not cart or not cart.items.exists():
        return redirect("/")

    return render(
        request,
        "store/checkout.html",
        checkout_context(cart),
    )


@require_POST
def place_order(request):
    cart = get_current_cart(request)

    if not cart:
        return redirect("/")

    customer_name = request.POST.get("customer_name", "").strip()
    email = request.POST.get("email", "").strip()
    phone = request.POST.get("phone", "").strip()
    address_line = request.POST.get("address_line", "").strip()
    city = request.POST.get("city", "").strip()
    state = request.POST.get("state", "").strip()
    postal_code = request.POST.get("postal_code", "").strip()
    notes = request.POST.get("notes", "").strip()

    required_fields = [
        customer_name,
        phone,
        address_line,
        city,
        state,
        postal_code,
    ]

    if not all(required_fields):
        return render(
            request,
            "store/checkout.html",
            checkout_context(cart, "Please complete all required fields."),
        )
    # Validate customer details on the server
    if len(customer_name) > 160:
        error = "Name must be 160 characters or fewer."

    elif len(email) > 254:
        error = "Email address is too long."

    elif email:
        try:
            validate_email(email)
        except ValidationError:
            error = "Please enter a valid email address."
        else:
            error = None
    else:
        error = None

    if error:
        return render(
            request,
            "store/checkout.html",
            checkout_context(cart, error),
        )

    # Validate phone number
    phone_digits = re.sub(r"\D", "", phone)

    if (
        not re.fullmatch(r"[0-9+\-\s()]{7,20}", phone)
        or not 7 <= len(phone_digits) <= 15
    ):
        return render(
            request,
            "store/checkout.html",
            checkout_context(cart, "Please enter a valid phone number."),
        )

    # Validate Indian PIN code
    if not re.fullmatch(r"[1-9][0-9]{5}", postal_code):
        return render(
            request,
            "store/checkout.html",
            checkout_context(cart, "Please enter a valid 6-digit PIN code."),
        )

    # Limit unnecessarily long address and notes
    if (
        len(city) > 100
        or len(state) > 100
        or len(address_line) > 500
        or len(notes) > 1000
    ):
        return render(
            request,
            "store/checkout.html",
            checkout_context(cart, "One or more address fields are too long."),
        )

    try:
        with transaction.atomic():

            locked_cart = Cart.objects.select_for_update().filter(
                session_key=request.session.session_key
            ).first()

            if not locked_cart:
                raise CheckoutError("Your bag is empty.")

            cart_items = list(
                locked_cart.items.select_for_update().all()
            )

            if not cart_items:
                raise CheckoutError("Your bag is empty.")

            locked_products = []

            # Recheck stock immediately before creating the order.
            for item in cart_items:
                try:
                    product = Product.objects.select_for_update().get(
                        pk=item.product_id
                    )
                except Product.DoesNotExist:
                    raise CheckoutError(
                        "A product in your bag is no longer available."
                    )

                if not product.is_active:
                    raise CheckoutError(
                        f"{product.name} is no longer available."
                    )

                if item.quantity > product.stock:
                    raise CheckoutError(
                        f"Only {product.stock} units of "
                        f"{product.name} are currently available."
                    )

                locked_products.append((item, product))

            subtotal = sum(
                product.price * item.quantity
                for item, product in locked_products
            )

            shipping_fee = 0
            total = subtotal + shipping_fee

            order = Order.objects.create(
                customer_name=customer_name,
                email=email,
                phone=phone,
                address_line=address_line,
                city=city,
                state=state,
                postal_code=postal_code,
                notes=notes,
                subtotal=subtotal,
                shipping_fee=shipping_fee,
                total=total,
                payment_method="cod",
                payment_status="pending",
                status="placed",
            )

            # Save purchased items and deduct stock.
            for item, product in locked_products:
                OrderItem.objects.create(
                    order=order,
                    product=product,
                    product_id_snapshot=product.pk,
                    product_name=product.name,
                    unit_price=product.price,
                    quantity=item.quantity,
                    selected_size=item.selected_size,
                    selected_colour=item.selected_colour,
                )

                product.stock -= item.quantity
                product.save(update_fields=["stock", "updated_at"])

            # Empty the cart only after the order is successfully created.
            locked_cart.items.all().delete()

        request.session["last_order_id"] = order.pk

        return redirect(f"/order/success/{order.pk}/")

    except CheckoutError as exc:
        cart = get_current_cart(request)

        return render(
            request,
            "store/checkout.html",
            checkout_context(cart, str(exc)),
        )


@require_GET
def order_success(request, order_id):
    if request.session.get("last_order_id") != order_id:
        return redirect("/")

    order = get_object_or_404(
        Order.objects.prefetch_related("items"),
        pk=order_id,
    )

    return render(
        request,
        "store/order_success.html",
        {"order": order},
    )