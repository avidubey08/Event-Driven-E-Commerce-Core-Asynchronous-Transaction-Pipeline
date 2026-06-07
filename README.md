# 🛍️ Event-Driven E-Commerce Core & Asynchronous Transaction Pipeline

![Python](https://img.shields.io/badge/Python-3.11%2B-blue?style=for-the-badge&logo=python)
![Django](https://img.shields.io/badge/Django-4.2%2B-green?style=for-the-badge&logo=django)
![DRF](https://img.shields.io/badge/DRF-3.14%2B-red?style=for-the-badge&logo=django)
![Redis](https://img.shields.io/badge/Redis-7-red?style=for-the-badge&logo=redis)
![Celery](https://img.shields.io/badge/Celery-Ready-green?style=for-the-badge&logo=celery)
![Docker](https://img.shields.io/badge/Docker-Ready-blue?style=for-the-badge&logo=docker)
![NGINX](https://img.shields.io/badge/NGINX-Gateway-green?style=for-the-badge&logo=nginx)

A production-ready, high-performance full-stack e-commerce marketplace platform featuring a premium, responsive glassmorphic frontend interface connected to a containerized Django REST framework backend with Redis caching and asynchronous background tasks.

---

## 🏗️ System Architecture

```
                               ┌────────────────────────────────────────┐
                               │           [ Clients / UI ]             │
                               └───────────────────┬────────────────────┘
                                                   │ (HTTP Requests)
                                                   ▼
                                           [ Port 80 (NGINX) ]
                                                   │
                             ┌─────────────────────┴─────────────────────┐
              (Static / Media files path)                                (API requests)
                             ▼                                           ▼
                     [ Serves directly ]                      [ Port 8000 (Gunicorn) ]
                                                                         │
                                                                         ▼
                                                              [ Django Core Engine ]
                                                                         │
                                 ┌───────────────────────────────────────┼──────────────────────────────────────┐
                                 │ (Read queries)                        │ (Write operations)                   │ (Enqueues Tasks)
                                 ▼                                       ▼                                      ▼
                         [ Redis Cache ]                           [ PostgreSQL ]                        [ Redis Broker ]
                                                                                                                ▲
                                                                                                                │
                                                                                                          (Pulls Tasks)
                                                                                                                │
                                                                                                          [ Celery Worker ]
                                                                                                                ▲
                                                                                                                │
                                                                                                     (Triggers periodic runs)
                                                                                                                │
                                                                                                          [ Celery Beat ]
```

---

## 🔥 Key Features

* **Premium Dark Mode UI**: A responsive, gorgeous frontend utilizing CSS variables, glassmorphic layouts, outfits typography, and micro-interactions.
* **State Management**: Zero-dependency frontend architecture managing JWT authentication states, product filtering, dynamic searches, cart quantities, and orders.
* **Double-Layer Caching**: Redis-backed list caching and retrieve hooks utilizing `django-redis` to reduce PostgreSQL read pressure.
* **Asynchronous Jobs Queue**: Offloads time-consuming tasks (sending emails and compiling PDF invoices via `reportlab`) to Celery background workers.
* **Scheduled Tasks Scheduler**: Celery Beat cron monitors pending carts and automatically cancels unpaid orders after 30 minutes to restore stock limits.
* **Payment Webhook Verification**: End-to-end payment pipeline using Razorpay that verifies digital webhook signatures for maximum security.
* **Single Gateway Nginx**: Single-entry routing mapping frontend directories at `/` and backend operations at `/api/` or `/admin/`.

---

## ⚡ Performance Benchmarks & Testing Methodology

To validate the scalability, responsiveness, and resource efficiency of this architecture under stress, load tests were executed using professional diagnostics tools including **ApacheBench (ab)**, **Redis Latency Diagnostics**, and **Docker Stats**.

### 1. Backend Core & Caching Latency (ApacheBench)
We simulated a high-concurrency client load against the pre-cached catalog list endpoint (`GET /api/products/`) to measure the performance of our Cache-Aside implementation via Redis.

**Benchmark Setup:**
* **Total Requests:** 1,000
* **Concurrency Level:** 50 simultaneous connections (simulating concurrent active users)
* **Target Endpoint:** `http://localhost:8000/api/products/`

**Key Performance Metrics:**
* **Throughput (Requests per Second):** `507.23 #/sec` (mean)
* **Perceived Client-Side Latency:** `98.574 ms` (mean, across concurrent connections)
* **Server-Side Thread Processing Latency:** `1.971 ms` (mean, across all concurrent requests)
* **Data Transfer Rate:** `271.99 Kbytes/sec` received

**Tail Latency Distribution (SLA Analysis):**
The request completion distribution demonstrates exceptional stability, verifying that there are no processing bottlenecks or resource starvation issues under load:
* **50% (Median):** `96 ms`
* **75%:** `99 ms`
* **90%:** `104 ms`
* **95%:** `119 ms`
* **99%:** `120 ms`
* **100% (Worst Case / Tail Latency):** `122 ms`

*Analysis:* The extremely tight delta between the 50th percentile (96ms) and 100th percentile (122ms) confirms a highly predictable system SLA with minimal response jitter under concurrency.

---

### 2. Cache Tier Micro-Benchmarks (Redis Latency)
To verify that the Redis container was running without memory bloat or network overhead, we ran baseline latency checks inside the Redis server.

**Diagnostics Command:**
```bash
docker compose exec redis redis-cli --latency
```

**Results (over 10,864 samples):**
* **Minimum Response Time:** `0 ms`
* **Maximum Response Time:** `2 ms`
* **Average Response Time:** `0.26 ms`

*Analysis:* With an average latency of **260 microseconds**, the caching layer serves as an ultra-fast buffer, drastically reducing PostgreSQL connection pool pressure.

---

### 3. Container Resource Footprints (Docker Footprint Analysis)
During full load test executions, we monitored the runtime containers using `docker stats` to verify resource containment and footprint efficiency:

| Container | CPU Usage (Idle) | Memory Usage | Net I/O (Tx/Rx) | PIDs | Role in Pipeline |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`nginx`** | `0.00%` | `16.86 MiB` | `324 kB / 1.08 MB` | 21 | Reverse-proxy & Static asset delivery |
| **`web`** (Gunicorn/Django) | `0.02%` | `82.69 MiB` | `326 kB / 411 kB` | 1 | API Core Engine |
| **`celery-beat`** | `0.00%` | `72.76 MiB` | `19.6 kB / 23.4 kB` | 1 | Cron scheduler |
| **`ngrok`** | `0.59%` | `10.82 MiB` | `293 kB / 284 kB` | 13 | Secure webhook gateway tunnel |

*Analysis:* The entire system stack (excluding database storage) runs on less than **190 MiB** of memory. This minimal footprint makes it ideal for deployment on cost-effective cloud instances while maintaining high throughput.

---

### 🛠️ How to Perform Load Testing & Diagnostics

To reproduce these metrics on your own machine:

1. **Install Performance Utilities inside Backend Container:**
   Since ApacheBench is not pre-installed in the python base image, install it via the package manager:
   ```bash
   docker compose exec web apt-get update && docker compose exec web apt-get install -y apache2-utils
   ```

2. **Execute Caching Benchmarks:**
   Run ApacheBench directly within the container network:
   ```bash
   # Test cached API list retrieval (1,000 total requests, 50 concurrency)
   docker compose exec web ab -n 1000 -c 50 "http://localhost:8000/api/products/"
   ```

3. **Check Event-Driven Queue Latency:**
   Verify that Celery is offloading work asynchronously. On Windows, use PowerShell to monitor the web logs during a webhook event:
   ```powershell
   docker compose logs web | Select-String "POST /api/payments/razorpay/webhook/"
   ```
   Alternatively, on Linux/macOS:
   ```bash
   docker compose logs web | grep "POST /api/payments/razorpay/webhook/"
   ```
   *(Note that the HTTP response returns in <20ms because the PDF invoice compile and SMTP email send actions are pushed to the background queue immediately).*

---

## 🗂️ Project Structure

```
Event-Driven E-Commerce Core & Asynchronous Transaction Pipeline/
├── docker-compose.yml       # Multi-container service definitions
├── Makefile                 # Docker automation tool shortcuts
├── nginx/
│   └── default.conf         # Gateway routing mapping & virtual hosts config
├── frontend/
│   ├── index.html           # Core DOM layout & modal templates
│   ├── style.css            # Custom CSS styles, HSL palettes, and glassmorphic designs
│   └── app.js               # Client API calls, state management, & Razorpay events handler
└── backend/
    ├── requirements.txt     # Python project dependencies
    ├── Dockerfile           # Multi-stage image build config
    ├── manage.py            # Django administrative script
    ├── config/              # Central configurations (settings, urls, celery, logging)
    ├── users/               # Custom User roles & Auth views
    ├── products/            # Catalog lists, detail pages, & Redis cache hooks
    ├── orders/              # Cart controllers, checkout methods, & async Celery tasks
    └── payments/            # Razorpay orders, webhook checks, & refund handlers
```

---

## 🛠️ Technology Stack

| Category | Technologies |
| :--- | :--- |
| **Frontend UI** | HTML5, Vanilla CSS3, Modern JavaScript (ES6+), FontAwesome Icons |
| **Backend Core** | Django, Django REST Framework (DRF) |
| **User Authentication** | djangorestframework-simplejwt (JWT Tokens) |
| **Databases** | PostgreSQL (Primary Store), Redis (Cache & Broker) |
| **Background Queue** | Celery + Celery Beat Scheduler |
| **PDF Compiler** | ReportLab |
| **Web Gateway / WSGI**| Gunicorn, NGINX |
| **Payment Gateways** | Razorpay, Stripe |
| **Containerization** | Docker, Docker Compose |
| **Local Tunneling** | Ngrok (for webhooks testing) |

---

## 🚀 Setup & Installation

### Prerequisites
Make sure you have [Docker](https://www.docker.com/) and [Docker Compose](https://docs.docker.com/compose/) installed on your machine.

### 1. Clone & Configure Variables
Copy the template configuration file:
```bash
cd backend/
cp .env.example .env
```
Open the `.env` file and replace the credentials with your database preferences, SMTP settings, and payment gateway secret keys.

### 2. Start Application Containers
From the root directory of the project, spin up the entire application stack:
```bash
make up
```
This launches Nginx, PostgreSQL, Redis, Django, Celery, Celery Beat, and Ngrok tunnel services in the background.

### 3. Run Migrations & Create Administrator
Create database schemas and an admin account:
```bash
make migrate
make createsuperuser
```

### 4. Access URLs
* **Frontend Storefront**: http://localhost/
* **Django API Admin**: http://localhost/admin/
* **Ngrok Web Tunnel Dashboard**: http://localhost:4040/

---

## 💳 Razorpay Payment & Webhook Flow

1. **Order Creation**: When a customer clicks checkout, the frontend creates an Order in our database (Status: `Pending`).
2. **Gateway Initiation**: The backend contacts Razorpay using their SDK to generate a unique transaction ID.
3. **Checkout Display**: The frontend invokes Razorpay's overlay widget, prompting secure credentials entry.
4. **Signature Checks**: On completion, Razorpay's servers call our Ngrok tunnel URL: `POST /api/payments/razorpay/webhook/`.
5. **Fulfillment**: The backend verifies the signature. If genuine, it updates the order status to `Paid`, reduces product stock, and schedules background jobs for invoices and confirmation emails.
