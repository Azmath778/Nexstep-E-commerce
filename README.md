# NEXSTEP — Django Storefront Starter

A responsive fashion and footwear storefront inspired by the supplied NEXSTEP reference. It includes a cinematic campaign hero, shoe/clothing/accessory categories, curated collections, product filters, search, quick-view modal, size/colour selection, wishlist feedback, and a browser-persisted demo cart.

## Requirements

- Python 3.10 or newer (Python 3.13 is supported by the selected Django 5.2 line)
- pip

The starter uses SQLite by default so it runs without XAMPP or a separate database. Product content is currently supplied by `store/views.py`; the cart is a front-end demo stored in the browser's `localStorage`.

## Run locally (Windows / VS Code)

Open this folder in VS Code, then run these commands in the terminal:

```powershell
py -m venv venv
venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Open **http://127.0.0.1:8000/** in your browser.

### macOS / Linux

```bash
python3 -m venv venv
source venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

## Project structure

```text
nexstep_store/
├── manage.py
├── requirements.txt
├── nexstep_project/       # Django project settings and URL configuration
├── store/                 # Homepage view and demo product data
├── templates/store/       # Django homepage template
└── static/store/
    ├── css/style.css      # Responsive layout, transitions and hover states
    ├── js/main.js         # Search, filters, quick view and demo cart
    └── images/            # Local WebP image assets cropped from your reference
```

## Before publishing

1. Run the site locally and check it at desktop, tablet and mobile widths.
2. Replace the demo product data and reference-derived imagery with product photography you own or are licensed to use.
3. Connect products to Django models and a database when you are ready for real inventory and orders.
4. Connect authentication, checkout and a payment provider before accepting real orders. The current checkout button is intentionally a demo message; no payment is collected.
5. For deployment, set `DEBUG = False`, use a strong environment-based `SECRET_KEY`, configure `ALLOWED_HOSTS`, and run `python manage.py collectstatic`.

## Push to GitHub

Create an empty GitHub repository, then from this folder run:

```bash
git init
git add .
git commit -m "Build NEXSTEP storefront"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Replace the remote URL with your repository URL. Do not commit your virtual environment, local database, secrets, or real customer data.

## Use the storefront in an existing Django project

If you already have a Django e-commerce project, do not overwrite it with this starter. Copy `store/`, `templates/store/`, and `static/store/` into your project; add `store` to `INSTALLED_APPS`; and include `path("", include("store.urls"))` in the appropriate URL configuration. If your project already has a homepage route, choose a non-conflicting URL or merge the view/template into your existing app.
