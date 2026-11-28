# PixelCraftStudio — Frontend Application

Modern Next.js 16 (App Router) public storefront, templates marketplace, and administrative content management dashboard.

Served at [http://localhost:3000](http://localhost:3000/).

---

## Architecture & Features

- **Framework:** Next.js 16.4.6 with React 19 and TypeScript
- **Styling:** Tailwind CSS + Framer Motion GPU-accelerated animations
- **Accessibility:** WCAG 2.1 AA compliant skip link, visible focus rings (`focus-visible:ring-2`), and OS-level `prefers-reduced-motion` integration
- **Rendering Strategy:**
  - **Static Pages with ISR:** 60-second Incremental Static Regeneration (`export const revalidate = 60`) on `/products`, `/portfolio`, `/services`, `/about`, and `/contact`.
  - **Dynamic SSG Products:** Prerendered at build time via `generateStaticParams()` matching live PostgreSQL products.
  - **On-Demand Server Rendering:** Real-time dynamic order tracking at `/orders/[orderNumber]`.
  - **Client App Shell:** Private staff management portal at `/admin/dashboard`.
- **SEO & Structured Data:** Dynamic `/sitemap.xml` mapping live database products, `/robots.txt` disallowing `/admin`, and Schema.org JSON-LD rich snippets.

---

## Required Environment Variables

Create `.env.local` inside this directory (inspect [.env.example](.env.example) and [.env.production.example](.env.production.example)):

```ini
# REST API Base URL (Points to the Express backend API)
NEXT_PUBLIC_API_URL="http://localhost:5000/api"

# Canonical Site URL
NEXT_PUBLIC_SITE_URL="http://localhost:3000"
```

> [!NOTE]
> In production, update `NEXT_PUBLIC_API_URL` to your live backend domain (e.g. `https://api.yourdomain.com/api`) and `NEXT_PUBLIC_SITE_URL` to `https://yourdomain.com`.

---

## Local Development Scripts

Run these commands from within the `frontend/` directory (or use the root workspace scripts):

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts local Next.js development server at [http://localhost:3000](http://localhost:3000/) |
| `npm run build` | Compiles optimized production build (`next build --webpack`) |
| `npm run start` | Starts production server locally on port 3000 |
| `npm run lint` | Runs ESLint verification |

---

## Key Pages & Routes

- `/` — Homepage featuring hero, value proposition, and featured products
- `/products` — Filterable digital products catalog
- `/products/[slug]` — Dynamic product detail page with pricing, features, and license info
- `/portfolio` — Client case studies and projects showcase
- `/services` — Studio agency services and custom web engineering tiers
- `/contact` — Client inquiry form with anti-spam honeypot defense
- `/checkout` — Authoritative checkout with Stripe Checkout and Razorpay UPI QR
- `/orders/[orderNumber]` — Real-time order tracking and secure digital asset download portal
- `/admin/login` — Administrator authentication form
- `/admin/dashboard` — Content management, orders, customer records, and activity audit logs
