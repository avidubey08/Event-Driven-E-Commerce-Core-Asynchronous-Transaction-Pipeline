from django.core.management.base import BaseCommand
from products.models import Category, Product

class Command(BaseCommand):
    help = "Seeds the database with mock categories and products for local testing."

    def handle(self, *args, **options):
        self.stdout.write("Seeding database...")

        # 1. Create Categories
        tech_cat, _ = Category.objects.get_or_create(name="Technology")
        office_cat, _ = Category.objects.get_or_create(name="Office Gear")
        audio_cat, _ = Category.objects.get_or_create(name="Audio Accessories")

        # 2. Create Products
        products_data = [
            {
                "sku": "KB-MECH-01",
                "name": "Quantum Mechanical Keyboard",
                "description": "Premium mechanical keyboard with customizable RGB, hot-swappable switches, and aluminum frame.",
                "price": 4500.00,
                "inventory": 25,
                "category": tech_cat
            },
            {
                "sku": "MON-CURV-02",
                "name": "HyperScale Ultra-Wide Monitor",
                "description": "34-inch curved gaming and productivity monitor, 144Hz refresh rate, HDR400.",
                "price": 28999.00,
                "inventory": 10,
                "category": tech_cat
            },
            {
                "sku": "EAR-BUD-03",
                "name": "Acoustic Pro Wireless Earbuds",
                "description": "Active noise cancelling wireless earbuds with high-fidelity sound and 30-hour battery life.",
                "price": 5999.00,
                "inventory": 50,
                "category": audio_cat
            },
            {
                "sku": "CH-ERG-04",
                "name": "Ergonomic Lumbar Office Chair",
                "description": "High-back mesh desk chair with adjustable 3D armrests, headrest, and dynamic lumbar support.",
                "price": 12499.00,
                "inventory": 15,
                "category": office_cat
            },
            {
                "sku": "PAD-DESK-05",
                "name": "Microfiber Anti-Fray Desk Mat",
                "description": "Extended felt desk pad protecter with non-slip backing, size 900x400mm.",
                "price": 999.00,
                "inventory": 100,
                "category": office_cat
            }
        ]

        created_count = 0
        for data in products_data:
            prod, created = Product.objects.get_or_create(
                sku=data["sku"],
                defaults={
                    "name": data["name"],
                    "description": data["description"],
                    "price": data["price"],
                    "inventory": data["inventory"],
                    "category": data["category"]
                }
            )
            if created:
                created_count += 1

        self.stdout.write(self.style.SUCCESS(f"Successfully seeded {created_count} new products!"))
