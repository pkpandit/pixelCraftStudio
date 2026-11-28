# PixelCraftStudio — Backend API Server

High-performance, secure Node.js & Express REST API server providing authoritative business logic, database persistence, payment gateway processing, and protected digital asset fulfillment.

Served at [http://localhost:5000](http://localhost:5000/).

---

## Architecture & Features

- **Runtime & Language:** Node.js, Express 4, TypeScript (compiled to `dist/`)
- **Database & ORM:** PostgreSQL with Prisma ORM (13 models with exact `@db.Decimal(10,2)` financial precision)
- **Authentication & RBAC:** JWT Bearer tokens with real-time `isActive` database verification, HTTP-only refresh cookies, and `ADMIN` vs `SUPER_ADMIN` role guards
- **Payment Processing:** Dual integration with **Stripe Checkout** and **Razorpay UPI QR**
- **Webhook Security:** Raw-body Buffer preservation, HMAC-SHA256 signature verification, constant-time comparison (`timingSafeEqual`), and idempotency replay protection
- **Asset Fulfillment:** 15-minute cryptographically signed download tokens; unpaid or refunded orders are strictly blocked with **HTTP 403 Forbidden**
- **Infrastructure Defense:** Helmet HTTP security headers, origin-locked CORS whitelist, sliding-window rate limiters (anti-brute force), strict SVG upload ban (anti-XSS), and buffer magic-byte binary inspection
- **Media CDN:** Cloudinary image streaming and storage

---

## Required Environment Variables

Create `.env` inside this directory (inspect [.env.example](.env.example) and [.env.production.example](.env.production.example)):

```ini
PORT=5000
NODE_ENV=development

# PostgreSQL Connection (Prisma)
DATABASE_URL="postgresql://postgres:password@localhost:5432/pixelCraft?schema=public"

# Allowed Frontend Origins for CORS
FRONTEND_URL="http://localhost:3000"
CLIENT_URL="http://localhost:3000"

# JWT Authentication Secrets (Min 32 characters)
JWT_ACCESS_SECRET="your_access_secret_min_32_characters"
JWT_REFRESH_SECRET="your_refresh_secret_min_32_characters"
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Initial Super Admin Bootstrapper
SUPER_ADMIN_NAME="Studio Superadmin"
SUPER_ADMIN_EMAIL="admin@pixelcraftstudio.com"
SUPER_ADMIN_PASSWORD="YourUniquePasswordHere!"

# Cloudinary Media Storage
CLOUDINARY_CLOUD_NAME="your_cloudinary_cloud_name"
CLOUDINARY_API_KEY="your_cloudinary_api_key"
CLOUDINARY_API_SECRET="your_cloudinary_api_secret"

# Stripe Gateway (Test Mode: sk_test_... / pk_test_... / whsec_...)
STRIPE_SECRET_KEY="sk_test_YourStripeSecretKey"
STRIPE_PUBLISHABLE_KEY="pk_test_YourStripePublishableKey"
STRIPE_WEBHOOK_SECRET="whsec_YourStripeWebhookSigningSecret"

# Razorpay Gateway (Test Mode: rzp_test_...)
RAZORPAY_KEY_ID="rzp_test_YourRazorpayKeyId"
RAZORPAY_KEY_SECRET="YourRazorpayKeySecret"
RAZORPAY_WEBHOOK_SECRET="YourCustomWebhookSecret"
RAZORPAY_MERCHANT_VPA="pixelcraft@razorpay"
```

> [!NOTE]
> Generate secure 64-character hex keys locally using Node.js:  
> `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

---

## Local Development Scripts

Run these commands from within the `backend/` directory (or use the root workspace scripts):

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts Express backend in development watch mode via `tsx` |
| `npm run build` | Compiles TypeScript to production `dist/` folder via `rimraf dist && tsc` |
| `npm run start` | Runs the compiled production server (`node dist/server.js`) |
| `npm test` | Runs the full 8-suite automated security, payment, and upload test suite |
| `npm run prisma:status`| Checks database migration status against PostgreSQL |
| `npm run prisma:deploy`| Applies pending migrations to the database |
| `npm run seed` | Idempotently seeds categories, products, services, and default admin |

---

## API Routes Overview

All endpoints are dual-mounted on `/api` and `/api/v1` for backward compatibility:

| Endpoint | Method | Access | Description |
| :--- | :---: | :---: | :--- |
| `/api/health` | `GET` | Public | System and PostgreSQL database connection probe |
| `/api/auth/login` | `POST` | Public (Rate-limited) | Authenticate administrator & issue JWT access token |
| `/api/auth/refresh` | `POST` | Public | Refresh expired access token using HTTP-only cookie |
| `/api/products` | `GET` | Public | Active products catalog with category & search filters |
| `/api/products/:slug` | `GET` | Public | Single product details (downloadUrl redacted) |
| `/api/categories` | `GET` | Public | List active product categories |
| `/api/portfolio` | `GET` | Public | List portfolio projects |
| `/api/services` | `GET` | Public | List studio services |
| `/api/testimonials` | `GET` | Public | List client testimonials |
| `/api/contact` | `POST` | Public (Rate-limited) | Submit inquiry with anti-spam honeypot defense |
| `/api/checkout/session` | `POST` | Public (Rate-limited) | Create Stripe Checkout payment session |
| `/api/checkout/razorpay/order` | `POST` | Public (Rate-limited) | Create Razorpay order & dynamic UPI QR code |
| `/api/orders/track/:orderNumber` | `GET` | Public (Signed token) | Order tracking & payment status lookup |
| `/api/orders/download` | `GET` | Public (15m signed token) | Secure digital product asset download |
| `/api/webhooks/stripe` | `POST` | Stripe Server Only | Raw-body Stripe payment confirmation webhook |
| `/api/webhooks/razorpay` | `POST` | Razorpay Server Only | Raw-body Razorpay payment confirmation webhook |
| `/api/admin/dashboard` | `GET` | Admin / Super Admin | Real-time sales, order volume, and catalog stats |
| `/api/admin/products` | `GET/POST` | Admin / Super Admin | Product management and inventory CRUD |
| `/api/admin/orders` | `GET/PATCH`| Admin / Super Admin | Order lookup and status management |
| `/api/admin/activity-logs` | `GET` | Super Admin Only | Full administrative security audit trail |
