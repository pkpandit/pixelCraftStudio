# PixelCraftStudio — Full-Stack Monorepo

PixelCraftStudio is a digital product & UI design studio platform. The codebase is organized into two completely decoupled workspaces:

```
PixelCraftStudio/
├── frontend/             # Next.js 16 App Router, React, Tailwind CSS, Framer Motion
├── backend/              # Node.js, Express, TypeScript, MongoDB (Mongoose), JWT Auth
├── package.json          # Root workspace orchestration scripts
└── README.md
```

---

## Workspace Structure

### 1. `frontend/` (Client Application)
- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Styling**: Tailwind CSS + Framer Motion
- **Port**: `http://localhost:3000`
- **Environment**: `.env.local` configured with `NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1`
- **Resilience**: Integrated REST API client in [frontend/lib/api.ts](frontend/lib/api.ts) with automatic fallback to local catalog data for offline or zero-downtime operation.

### 2. `backend/` (REST API Server)
- **Runtime**: Node.js + Express + TypeScript
- **Database**: MongoDB via Mongoose ODM
- **Authentication**: JWT (JSON Web Tokens) with `bcrypt` password hashing (12 salt rounds)
- **Validation**: Strict Zod schema validation on request body, query, and params
- **Security**: Helmet, Morgan, strict CORS whitelist (`http://localhost:3000`), standardized error handling
- **Port**: `http://localhost:5000` (`/api/v1` endpoint prefix)
- **Seeder**: Built-in seed script to populate products, services, and default admin

---

## Quick Start

### Prerequisites
- Node.js 18+ installed
- MongoDB instance running locally (`mongodb://127.0.0.1:27017`) or MongoDB Atlas URI

### 1. Install Dependencies
```bash
# From the root directory:
npm run install:all
```
*Or individually:*
```bash
cd frontend && npm install
cd ../backend && npm install
```

### 2. Configure Environment Variables
- **Backend**: Inspect [backend/.env.example](backend/.env.example). Copy to `backend/.env` if not already present:
  ```env
  PORT=5000
  NODE_ENV=development
  MONGODB_URI=mongodb://127.0.0.1:27017/pixelcraftstudio
  FRONTEND_URL=http://localhost:3000
  JWT_SECRET=super-secret-jwt-key-replace-in-production-min32chars
  JWT_EXPIRES_IN=7d
  ```
- **Frontend**: Inspect [frontend/.env.example](frontend/.env.example). [frontend/.env.local](frontend/.env.local) is pre-configured with:
  ```env
  NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
  ```

### 3. Seed Database (Products, Services, Admin Account)
```bash
# From root:
npm run seed:backend

# Or from backend/:
cd backend
npm run seed
```
This populates MongoDB with:
- 5 Digital Products (`saas-launchpad-pro`, `apex-design-system-figma`, etc.)
- 5 Studio Services (`custom-website-design`, `website-development`, etc.)
- Default Superadmin Account: `admin@pixelcraftstudio.com` / `AdminPassword123!`

### 4. Run Development Servers
Open two terminal tabs:

**Terminal 1 — Backend API Server (`http://localhost:5000`):**
```bash
npm run dev:backend
# or cd backend && npm run dev
```

**Terminal 2 — Frontend Next.js Website (`http://localhost:3000`):**
```bash
npm run dev:frontend
# or cd frontend && npm run dev
```

---

## API Endpoints Overview

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/health` | Public | System health and uptime status |
| `POST` | `/api/v1/auth/register` | Public | Register new user (first user gets `superadmin`) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate admin user & receive JWT |
| `GET` | `/api/v1/auth/me` | Protected | Current user profile |
| `GET` | `/api/v1/products` | Public | Paginated products catalog with search & filters |
| `GET` | `/api/v1/products/:slug` | Public | Single product details by slug |
| `POST` | `/api/v1/products` | Admin | Create new digital product |
| `PUT` | `/api/v1/products/:id` | Admin | Update product details |
| `DELETE` | `/api/v1/products/:id` | Admin | Soft-delete product |
| `GET` | `/api/v1/services` | Public | Studio services list |
| `POST` | `/api/v1/inquiries` | Public | Submit client project inquiry |
| `GET` | `/api/v1/inquiries` | Admin | View client inquiries with status pipeline |
| `PATCH` | `/api/v1/inquiries/:id/status` | Admin | Update inquiry status (`pending`, `in-review`, etc.) |
| `GET` | `/api/v1/admin/stats` | Admin | Aggregated dashboard revenue & inventory metrics |

---

## Production Build

```bash
# Build frontend
npm run build:frontend

# Build backend (compiles TypeScript to dist/)
npm run build:backend
```
