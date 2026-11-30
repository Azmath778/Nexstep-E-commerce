from django.core.management.base import BaseCommand

from store.models import Product
# IMPORTANT: run this command before replacing the original views.py. The
# original file contains the PRODUCTS list that this command imports.
from store.views import PRODUCTS


class Command(BaseCommand):
    help = "Import the existing hard-coded NEXSTEP catalogue into the database."

    def handle(self, *args, **options):
        imported = 0

        for position, item in enumerate(PRODUCTS, start=1):
            defaults = {
                "name": item["name"],
                "slug": item["slug"],
                "category": item["category"],
                "type": item.get("type", ""),
                "price": item["price"],
                "old_price": item.get("old_price"),
                "tag": item.get("tag", ""),
                "image_url": item.get("image_url", ""),
                "image_fit": item.get("image_fit", "cover"),
                "description": item.get("description", ""),
                "colours": item.get("colours", []),
                "sizes": item.get("sizes", []),
                "material": item.get("material", ""),
                "fit": item.get("fit", ""),
                "details": item.get("details", []),
                "sort_order": position,
                "is_active": True,
            }

            Product.objects.update_or_create(
                id=item["id"],
                defaults=defaults,
            )
            imported += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Successfully imported or updated {imported} NEXSTEP products."
            )
        )
        self.stdout.write(
            self.style.WARNING(
                "Stock is set to 0 until you enter actual quantities in Django admin."
            )
        )
