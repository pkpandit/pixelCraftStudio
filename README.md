# PixelCraftStudio

PixelCraftStudio is a modern, production-ready digital products studio, website templates marketplace, and bespoke web development platform. Built with a decoupled monorepo architecture using **Next.js 16 (App Router)** on the frontend and a robust **Node.js, Express, TypeScript, Prisma, and PostgreSQL** backend with dual payment processing via **Stripe Checkout** and **Razorpay UPI QR**.

---

## Workspace Structure

[frontend/](https://github.com/pkpandit/pixelCraftStudio/blob/main/frontend/README.md): Next.js public website and admin panel, served at [http://localhost:3000](http://localhost:3000/).

[backend/](https://github.com/pkpandit/pixelCraftStudio/blob/main/backend/README.md): Node.js, Express, TypeScript, Prisma, PostgreSQL, Stripe, Razorpay, JWT, Zod, and Cloudinary API, served at [http://localhost:5000](http://localhost:5000/).

---

## Local Service URLs

When running locally in development:

- **Frontend Storefront:** [http://localhost:3000](http://localhost:3000/)
- **Backend API Base:** [http://localhost:5000/api](http://localhost:5000/api)
- **Backend Health Check:** [http://localhost:5000/api/health](http://localhost:5000/api/health)
- **Admin Login:** [http://localhost:3000/admin/login](http://localhost:3000/admin/login)
- **Admin Dashboard (after login):** [http://localhost:3000/admin/dashboard](http://localhost:3000/admin/dashboard)

> [!IMPORTANT]
> **The backend server and PostgreSQL database are required for the frontend to work.**  
> The Next.js frontend is 100% database-driven. All digital products, categories, portfolio projects, client testimonials, contact submissions, and checkout workflows fetch dynamically from the Express backend API.

---

## Tech Stack Overview

### Frontend
- **Framework:** Next.js 16.4.6 (App Router) + React 19 + TypeScript
- **Styling:** Tailwind CSS + Framer Motion (GPU-accelerated animations)
- **Image Engine:** `next/image` with automatic AVIF and WebP transcoding
- **Accessibility:** WCAG 2.1 AA compliant, skip-to-content bypass link, visible focus rings, and `prefers-reduced-motion` integration
- **SEO:** Dynamic `/sitemap.xml`, `/robots.txt`, and Schema.org `Product` / `AggregateRating` JSON-LD structured data

### Backend
- **Runtime:** Node.js + Express 4 + TypeScript (compiles to `dist/`)
- **Database & ORM:** PostgreSQL + Prisma ORM (13 models with financial decimal precision)
- **Payments:** Dual gateway integration with Stripe Checkout and Razorpay UPI QR
- **Security:** Raw-body webhook signature verification, timing-safe HMAC validation, idempotency replay protection, and 15-minute signed digital download tokens
- **Protection:** Helmet HTTP headers, origin-locked CORS whitelist, sliding-window rate limiters, strict SVG upload ban (anti-XSS), and buffer magic-byte binary inspection
- **Media CDN:** Cloudinary image and digital asset streaming

---

## Required Environment Variables

Both the frontend and backend require environment configuration files before starting. Template files with safe placeholder values are provided:

### 1. Backend Variables (`backend/.env`)
Inspect [backend/.env.example](backend/.env.example) and [backend/.env.production.example](backend/.env.production.example). The following variables are required:

| Variable | Description | Example / Origin |
| :--- | :--- | :--- |
| `PORT` | Local backend listening port | `5000` |
| `NODE_ENV` | Environment mode | `development` or `production` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://USER:PASSWORD@localhost:5432/pixelCraft?schema=public` |
| `FRONTEND_URL` | Allowed frontend origin for CORS | `http://localhost:3000` (Local) / `https://pixelcraftstudio.com` (Prod) |
| `CLIENT_URL` | Client domain fallback | `http://localhost:3000` |
| `JWT_ACCESS_SECRET` | Secret for 15-minute JWT access tokens (Min 32 chars) | Generated random 64-character hex |
| `JWT_REFRESH_SECRET` | Secret for 7-day JWT refresh tokens (Min 32 chars) | Generated random 64-character hex |
| `SUPER_ADMIN_PASSWORD` | Password for initial bootstrap admin | Strong unique password (cannot be default in production) |
| `STRIPE_SECRET_KEY` | Stripe API Secret Key | `sk_test_...` (or `sk_live_...`) |
| `STRIPE_WEBHOOK_SECRET`| Stripe Webhook Signing Secret | `whsec_...` |
| `RAZORPAY_KEY_ID` | Razorpay Merchant Key ID | `rzp_test_...` (or `rzp_live_...`) |
| `RAZORPAY_KEY_SECRET` | Razorpay Key Secret | From Razorpay Dashboard |
| `RAZORPAY_WEBHOOK_SECRET` | Custom Webhook Secret | Configured in Razorpay Webhooks |
| `CLOUDINARY_*` | Cloudinary Cloud Name, API Key, & API Secret | From Cloudinary Dashboard |

> [!NOTE]
> Generate secure 64-character hex keys locally using Node.js:  
> `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

### 2. Frontend Variables (`frontend/.env.local`)
Inspect [frontend/.env.example](frontend/.env.example) and [frontend/.env.production.example](frontend/.env.production.example):

| Variable | Description | Value |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | Backend REST API endpoint base | `http://localhost:5000/api` |
| `NEXT_PUBLIC_SITE_URL` | Canonical frontend site URL | `http://localhost:3000` |

---

## Local Development Quick Start

Follow these steps to run the entire studio locally:

### 1. Prerequisites
- **Node.js:** v18.0.0 or higher (v20+ recommended)
- **PostgreSQL:** Running locally or a cloud database instance (e.g. Railway, Neon, Supabase)
- **npm:** v9.0.0 or higher

### 2. Clone and Install Dependencies
```bash
git clone https://github.com/pkpandit/pixelCraftStudio.git
cd pixelCraftStudio

# Install dependencies across all workspaces
npm run install:all
```

### 3. Configure Environment Files
Copy the example files and update them with your PostgreSQL credentials:
```bash
# Backend configuration
cp backend/.env.example backend/.env

# Frontend configuration
cp frontend/.env.example frontend/.env.local
```

### 4. Setup Database & Seed Initial Catalog
Apply the Prisma migration to create tables and seed the initial 5 categories, 6 production templates, 5 services, and default admin:
```bash
# Check migration status
npm run migrate:status

# Deploy Prisma schema migrations
npm run migrate:deploy

# Seed initial templates and default admin
npm run seed:backend
```

### 5. Start Full-Stack Studio
Start both the backend API and frontend Next.js server simultaneously with one command:
```bash
npm run dev
```

- Storefront: [http://localhost:3000](http://localhost:3000/)
- Backend Health: [http://localhost:5000/api/health](http://localhost:5000/api/health)
- Admin Login: [http://localhost:3000/admin/login](http://localhost:3000/admin/login)  
  *(Default seed credentials: `admin@pixelcraftstudio.com` / `AdminPassword123!`)*

---

## Root Monorepo Scripts Reference

All primary operations can be executed directly from the root workspace directory:

| Script | Command | Description |
| :--- | :--- | :--- |
| **`npm run dev`** | `node scripts/dev.mjs` | Starts **both** Express backend (5000) and Next.js frontend (3000) concurrently |
| **`npm run dev:frontend`** | `npm run dev --prefix frontend` | Starts frontend development server only |
| **`npm run dev:backend`** | `npm run dev --prefix backend` | Starts backend development server with `tsx` watch mode |
| **`npm run build`** | `npm run build:backend && npm run build:frontend` | Compiles backend TypeScript to `dist/` and compiles frontend production routes |
| **`npm test`** | `npm test --prefix backend && npm run lint --prefix frontend` | Runs the 8 backend automated security test suites and frontend ESLint |
| **`npm run migrate:status`** | `npm run prisma:status --prefix backend` | Checks Prisma database schema migration status |
| **`npm run migrate:deploy`** | `npm run prisma:deploy --prefix backend` | Safely applies pending SQL migrations in production |
| **`npm run seed:backend`** | `npm run seed --prefix backend` | Idempotently seeds categories, products, services, and default admin |
| **`npm run install:all`** | `npm i --prefix frontend && npm i --prefix backend` | Installs dependencies in both frontend and backend |

---

## Payment Webhook Architecture

PixelCraftStudio processes digital product sales through server-authoritative webhooks:

1. **Stripe Checkout Webhook:**
   - **Endpoint:** `POST /api/webhooks/stripe` (and `/api/v1/webhooks/stripe`)
   - **Verification:** Validates raw request buffer with `stripe.webhooks.constructEvent()` against `STRIPE_WEBHOOK_SECRET`.
   - **Events:** `checkout.session.completed`, `payment_intent.succeeded`, `payment_intent.payment_failed`.

2. **Razorpay UPI QR Webhook:**
   - **Endpoint:** `POST /api/webhooks/razorpay` (and `/api/v1/webhooks/razorpay`)
   - **Verification:** Computes HMAC-SHA256 signature using `RAZORPAY_WEBHOOK_SECRET` and performs constant-time validation (`crypto.timingSafeEqual`).
   - **Events:** `payment.captured`, `payment.failed`, `order.paid`.

3. **Digital Asset Protection:**
   - Orders become `PAID` exclusively via verified webhook events.
   - Digital download URLs are redacted from all public product API responses.
   - Customers receive a cryptographically signed download token valid for **15 minutes**. Unpaid, cancelled, or refunded orders receive **HTTP 403 Forbidden**.

---

## Production Deployment Notes

- **Frontend:** Hosted on **Vercel** pointing to the `frontend/` directory with `NEXT_PUBLIC_API_URL` set to your live backend domain (`https://api.yourdomain.com/api`).
- **Backend:** Hosted on **Railway**, **Render**, or a Node.js VPS pointing to the `backend/` directory with `NODE_ENV=production`.
- **Database:** Managed **PostgreSQL** (e.g. Railway PostgreSQL, Neon, AWS RDS, Supabase) with SSL enabled (`sslmode=require`). In production CI/CD, always run `npm run migrate:deploy` (never run `migrate reset` or `migrate dev`).
- **CORS:** The backend automatically strips trailing slashes and whitelists domains configured in `FRONTEND_URL` and `CLIENT_URL`.

---

## License

This project is proprietary and licensed under the PixelCraftStudio Commercial License. All rights reserved.
