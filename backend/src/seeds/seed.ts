import dotenv from "dotenv";
import bcrypt from "bcrypt";
import { AdminRole, ProductType, StockStatus } from "@prisma/client";
import { prisma } from "../config/prisma";

dotenv.config();

// =============================================================================
// 1. 5 Product Categories
// =============================================================================
const CATEGORIES = [
  {
    name: "Website Templates",
    slug: "website-templates",
    description: "Modern, responsive website templates that help you launch professional websites faster.",
  },
  {
    name: "React & Next.js Templates",
    slug: "react-and-nextjs-templates",
    description: "Reusable website templates and starter projects built for modern web development.",
  },
  {
    name: "Admin Dashboard Templates",
    slug: "admin-dashboard-templates",
    description: "Clean, organized dashboard interfaces for SaaS products, business tools, and web applications.",
  },
  {
    name: "Figma UI Kits",
    slug: "figma-ui-kits",
    description: "Reusable UI components and design resources that help you design interfaces more efficiently.",
  },
  {
    name: "Graphic Design Templates",
    slug: "graphic-design-templates",
    description: "Ready-to-customize design resources for presentations, social media, marketing, and creative projects.",
  },
];

// =============================================================================
// 2. 6 Products (Storefront Complete)
// =============================================================================
const PRODUCTS = [
  {
    slug: "saas-launchpad-pro",
    title: "SaaS Launchpad Pro",
    productType: ProductType.NEXTJS_TEMPLATE,
    targetCustomer: "Developers & Startup Founders",
    mainBenefit: "launch production-ready SaaS applications in days instead of months",
    tagline: "Production-ready Next.js 14 boilerplate with authentication, Stripe subscriptions, and dark mode.",
    description:
      "Build better digital experiences with SaaS Launchpad Pro, a professionally designed Next.js 14 boilerplate created to help developers and founders launch profitable SaaS applications in days instead of months.",
    price: 79.0,
    salePrice: 129.0,
    currency: "USD",
    categorySlug: "react-and-nextjs-templates",
    badge: "Best Seller",
    rating: 4.9,
    reviewsCount: 142,
    salesCount: 680,
    thumbnailUrl: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80",
    demoUrl: "https://example.com/demo/saas-launchpad",
    downloadUrl: "https://example.com/downloads/saas-launchpad-pro.zip",
    features: [
      "Next.js 14 App Router + Server Actions",
      "Stripe Customer Portal & Webhook Handlers",
      "Supabase / PostgreSQL Auth & Database",
      "Pre-built Dashboard, Settings, & Analytics UI",
      "Dark & Light mode with Tailwind CSS",
      "Lifetime updates and private GitHub access",
    ],
    technologies: ["Next.js 14", "React", "TypeScript", "Tailwind CSS", "Supabase", "Stripe", "Prisma"],
    included: [
      "Full Next.js 14 repository access with lifetime updates",
      "Stripe subscription integration & checkout session flow",
      "Supabase database schema with RLS and user authentication",
      "30+ pre-built React components, forms, and widgets",
      "Figma design tokens and style guide reference",
    ],
    notIncluded: ["Paid third-party API keys (Stripe, OpenAI, Resend)", "Custom backend modifications outside documentation"],
    keyFeatures: [
      {
        number: "01",
        title: "Full Stack Next.js 14 Architecture",
        description: "Built on the latest Next.js App Router with Server Actions, TypeScript type-safety, and streamlined data fetching for optimal performance.",
      },
      {
        number: "02",
        title: "Complete Stripe Subscription Billing",
        description: "Pre-configured pricing tables, checkout sessions, customer portal, and secure webhook event handlers for recurring SaaS revenue.",
      },
      {
        number: "03",
        title: "Authentication & Database Ready",
        description: "Social OAuth, magic links, session management, and relational database migrations ready to deploy with zero boilerplate.",
      },
    ],
    isFeatured: true,
    isActive: true,
    stockStatus: StockStatus.IN_STOCK,
    seoTitle: "SaaS Launchpad Pro — Next.js 14 Boilerplate Template",
    seoDescription: "Launch production-ready SaaS applications in days with pre-configured Stripe billing, auth, and database.",
  },
  {
    slug: "apex-design-system-figma",
    title: "Apex UI Design System",
    productType: ProductType.FIGMA_UI_KIT,
    targetCustomer: "Designers & Product Teams",
    mainBenefit: "design consistent, modern interfaces with speed and precision",
    tagline: "Comprehensive Figma UI kit with 800+ components, auto-layout 5.0, and tokenized styles.",
    description:
      "Build better digital experiences with Apex UI Design System, a professionally designed Figma UI kit created to help designers and product teams design modern interfaces with speed and precision.",
    price: 49.0,
    salePrice: 89.0,
    currency: "USD",
    categorySlug: "figma-ui-kits",
    badge: "Staff Pick",
    rating: 5.0,
    reviewsCount: 96,
    salesCount: 420,
    thumbnailUrl: "https://images.unsplash.com/photo-1581291518857-4e27b48ff24e?auto=format&fit=crop&w=800&q=80",
    demoUrl: "https://example.com/demo/apex-figma",
    downloadUrl: "https://example.com/downloads/apex-ui-figma.zip",
    features: [
      "800+ customizable Figma components with Auto-Layout",
      "Design token architecture synced for Tailwind CSS",
      "Light and Dark mode variables included",
      "25+ pre-designed responsive page templates",
      "Custom icon library with 200+ vector icons",
      "Regular updates with new components",
    ],
    technologies: ["Figma", "Auto-Layout 5.0", "Design Tokens", "WCAG 2.1"],
    included: [
      "Figma (.FIG) master file with components and styles",
      "Auto-Layout 5.0 compatible responsive components",
      "Light and dark color variable modes",
      "25+ full responsive desktop, tablet, and mobile layouts",
    ],
    notIncluded: ["Figma Professional license", "Custom coding of designs into HTML/React"],
    isFeatured: true,
    isActive: true,
    stockStatus: StockStatus.IN_STOCK,
    seoTitle: "Apex UI Design System — Comprehensive Figma UI Kit",
    seoDescription: "Design consistent, accessible interfaces in minutes with tokenized components and 25+ templates.",
  },
  {
    slug: "nexus-admin-dashboard",
    title: "Nexus Admin Dashboard",
    productType: ProductType.ADMIN_DASHBOARD,
    targetCustomer: "SaaS Creators & Engineers",
    mainBenefit: "build scalable analytics platforms with clean code",
    tagline: "Clean, organized dashboard interface for SaaS products, business tools, and web applications.",
    description:
      "Build better digital experiences with Nexus Admin Dashboard, a professionally designed dashboard template created to help SaaS creators build scalable analytics platforms with clean code.",
    price: 59.0,
    salePrice: 99.0,
    currency: "USD",
    categorySlug: "admin-dashboard-templates",
    rating: 4.8,
    reviewsCount: 64,
    salesCount: 290,
    thumbnailUrl: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80",
    demoUrl: "https://example.com/demo/nexus-dashboard",
    downloadUrl: "https://example.com/downloads/nexus-dashboard.zip",
    features: [
      "10+ dashboard variations for Finance, CRM, and Analytics",
      "Sortable, filterable datatables with pagination",
      "Dark and light theme toggles",
      "Reusable form components with validation",
      "Modular grid system with drag-and-drop layout support",
    ],
    technologies: ["Next.js 14", "React", "TypeScript", "Tailwind CSS", "Recharts"],
    included: [
      "Complete Next.js & React source code",
      "35+ pre-built dashboard and sub-navigation screens",
      "Interactive charts and data table components",
      "Mock data generators and TypeScript type definitions",
    ],
    notIncluded: ["Production backend database connection", "Paid third-party analytics API subscriptions"],
    isFeatured: true,
    isActive: true,
    stockStatus: StockStatus.IN_STOCK,
    seoTitle: "Nexus Admin Dashboard — React & Next.js Analytics Template",
    seoDescription: "Data-dense dashboard template with interactive Recharts, datatables, and auth flows.",
  },
  {
    slug: "foliocraft-website-template",
    title: "FolioCraft Website Template",
    productType: ProductType.NEXTJS_TEMPLATE,
    targetCustomer: "Freelancers & Creators",
    mainBenefit: "launch a high-converting, blazing-fast personal brand website",
    tagline: "Modern, responsive website template that helps you launch professional websites faster.",
    description:
      "Build better digital experiences with FolioCraft Website Template, a professionally designed website template created to help freelancers and creators launch high-converting portfolios effortlessly.",
    price: 39.0,
    salePrice: 69.0,
    currency: "USD",
    categorySlug: "website-templates",
    rating: 4.9,
    reviewsCount: 82,
    salesCount: 340,
    thumbnailUrl: "https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=800&q=80",
    demoUrl: "https://example.com/demo/foliocraft",
    downloadUrl: "https://example.com/downloads/foliocraft.zip",
    features: [
      "Zero-config deployment on Vercel or Netlify",
      "MDX powered blog and dynamic case study pages",
      "Framer Motion micro-interactions and transitions",
      "100/100 Lighthouse performance score",
      "Responsive contact modal with Formspree integration",
      "Clean semantic code structure",
    ],
    technologies: ["Next.js 14", "HTML5", "CSS3", "JavaScript", "Tailwind CSS"],
    included: [
      "Full Next.js / HTML template source code",
      "Responsive navigation, hero, portfolio, and contact sections",
      "Custom markdown blog engine with SEO tags",
    ],
    notIncluded: ["Domain registration and hosting fees", "Custom content writing"],
    isFeatured: true,
    isActive: true,
    stockStatus: StockStatus.IN_STOCK,
    seoTitle: "FolioCraft — Modern Freelance Portfolio & Website Template",
    seoDescription: "Launch a high-converting portfolio website with MDX blog and 100/100 Lighthouse scores.",
  },
  {
    slug: "brand-marketing-graphics",
    title: "Brand & Marketing Graphics Pack",
    productType: ProductType.GRAPHIC_TEMPLATE,
    targetCustomer: "Startups & Marketers",
    mainBenefit: "create polished marketing visuals in minutes",
    tagline: "Ready-to-customize design resources for presentations, social media, marketing, and creative projects.",
    description:
      "Build better digital experiences with Brand & Marketing Graphics Pack, a professionally designed graphic template collection created to help startups create polished marketing visuals in minutes.",
    price: 29.0,
    salePrice: 49.0,
    currency: "USD",
    categorySlug: "graphic-design-templates",
    rating: 4.7,
    reviewsCount: 45,
    salesCount: 180,
    thumbnailUrl: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80",
    demoUrl: "https://example.com/demo/brand-graphics",
    downloadUrl: "https://example.com/downloads/brand-graphics.zip",
    features: [
      "50+ Social media post & story templates",
      "15-slide investor pitch deck in Figma & Canva",
      "Device mockup templates with smart layouts",
      "Vector branding assets and geometric shapes",
      "High-resolution vector exports",
    ],
    technologies: ["Figma", "Canva", "SVG", "Vector Assets"],
    included: [
      "Figma (.FIG) master file with components and styles",
      "Canva template share links for instant browser editing",
      "Exported high-res SVG and PNG vector shapes",
    ],
    notIncluded: ["Canva Pro subscription", "Custom copywriting for pitch decks"],
    isFeatured: true,
    isActive: true,
    stockStatus: StockStatus.IN_STOCK,
    seoTitle: "Brand & Marketing Graphics Pack — Pitch Decks & Social Templates",
    seoDescription: "Create polished investor pitch decks and social media assets in minutes with Figma and Canva.",
  },
  {
    slug: "zenith-agency-landing",
    title: "Zenith Studio & Agency Template",
    productType: ProductType.NEXTJS_TEMPLATE,
    targetCustomer: "Design Agencies & Studios",
    mainBenefit: "showcase high-end client deliverables and win premium accounts",
    tagline: "Ultra-fast Next.js creative studio template with dark mode aesthetics and smooth micro-interactions.",
    description:
      "Zenith is an elite web template crafted specifically for digital agencies, creative studios, and senior consultants demanding visual authority, fast Core Web Vitals, and effortless case study showcases.",
    price: 49.0,
    salePrice: 89.0,
    currency: "USD",
    categorySlug: "website-templates",
    badge: "Trending",
    rating: 5.0,
    reviewsCount: 38,
    salesCount: 155,
    thumbnailUrl: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80",
    demoUrl: "https://example.com/demo/zenith-agency",
    downloadUrl: "https://example.com/downloads/zenith-agency.zip",
    features: [
      "Next.js App Router with smooth scroll reveals",
      "Interactive case study galleries and metrics widgets",
      "Client testimonial slider and interactive quote calculator",
      "Light and dark glassmorphic design system",
    ],
    technologies: ["Next.js 14", "React", "TypeScript", "Tailwind CSS", "Framer Motion"],
    included: [
      "Complete Next.js App Router source code",
      "12+ pre-designed page and section components",
      "Full typography and styling tokens",
    ],
    notIncluded: ["Custom video production assets", "Client hosting subscriptions"],
    isFeatured: true,
    isActive: true,
    stockStatus: StockStatus.IN_STOCK,
    seoTitle: "Zenith Studio & Agency Template — Next.js 14 Showcase",
    seoDescription: "Crafted for agencies and studios demanding exceptional visual polish and sub-second page performance.",
  },
];

// =============================================================================
// 3. 4 Portfolio Projects
// =============================================================================
const PROJECTS = [
  {
    slug: "finflow-analytics",
    title: "FinFlow - AI Wealth & Treasury Dashboard",
    client: "FinFlow Treasury Inc.",
    category: "Web App",
    year: "2024",
    image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80",
    summary: "Real-time financial intelligence dashboard empowering corporate treasury teams to monitor multi-currency payouts, assets, and cash flow in real time.",
    challenge: "The client suffered from fragmented spreadsheets and legacy banking APIs with 4+ hour sync delays, causing poor liquidity visibility for treasury directors.",
    solution: "Engineered a Next.js App Router platform powered by WebSockets, Tailwind CSS, and Recharts. Built automated alerts, optimistic data updates, and predictive cash flow charts.",
    results: [
      "Reduced treasury report generation time from 4 hours to instant real-time sync",
      "Over $14M monthly volume processed with zero downtime",
      "Sub-second page loads across high-density analytics tables",
    ],
    techStack: ["Next.js 14", "React", "TypeScript", "Tailwind CSS", "Node.js", "Recharts"],
    liveUrl: "https://example.com/demo/finflow",
    githubUrl: "https://github.com",
    featured: true,
    sortOrder: 1,
  },
  {
    slug: "neocommerce-storefront",
    title: "NeoCommerce - High-Speed Headless Storefront",
    client: "Neo Brands Ltd.",
    category: "E-Commerce",
    year: "2024",
    image: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80",
    summary: "Next-generation luxury streetwear e-commerce platform delivering instant page loads and seamless mobile-first checkout.",
    challenge: "The previous monolithic CMS suffered from slow mobile speeds (>4.2s), resulting in a cart abandonment rate exceeding 72% on smartphone traffic.",
    solution: "Rebuilt the storefront using Next.js App Router, Tailwind CSS, and Shopify Storefront GraphQL API with edge caching and instant cart interactions.",
    results: [
      "48% decrease in mobile bounce rate within 30 days of launch",
      "34% increase in completed checkout conversions",
      "Google Mobile Lighthouse score surged from 42 to 98",
    ],
    techStack: ["Next.js 14", "React", "Tailwind CSS", "Shopify API", "Zustand", "Stripe"],
    liveUrl: "https://example.com/demo/neocommerce",
    githubUrl: "https://github.com",
    featured: true,
    sortOrder: 2,
  },
  {
    slug: "echoai-prompt-studio",
    title: "EchoAI - Collaborative Prompt Studio",
    client: "Echo Labs AI",
    category: "Web App",
    year: "2023",
    image: "https://images.unsplash.com/photo-1581291518857-4e27b48ff24e?auto=format&fit=crop&w=800&q=80",
    summary: "A sleek developer workspace for writing, versioning, evaluating, and deploying LLM prompts across multiple model providers.",
    challenge: "Prompt engineers struggled with version drift, latency comparisons, and unorganized experimentation across OpenAI and Anthropic endpoints.",
    solution: "Designed and built an interactive multi-column collaborative IDE interface with real-time token count, latency benchmarking, and team workspace sharing.",
    results: [
      "12,000+ active developers onboarded within 60 days of launch",
      "Featured on Product Hunt Top 5 Products of the Day",
      "65% reduction in testing loops for prompt engineering teams",
    ],
    techStack: ["Next.js 14", "React", "TypeScript", "Tailwind CSS", "Supabase", "OpenAI API"],
    liveUrl: "https://example.com/demo/echoai",
    githubUrl: "https://github.com",
    featured: true,
    sortOrder: 3,
  },
  {
    slug: "pulsehealth-telemedicine",
    title: "PulseHealth - Patient Care & Telehealth Portal",
    client: "Pulse Health Network",
    category: "UI/UX Design",
    year: "2023",
    image: "https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=800&q=80",
    summary: "HIPAA-compliant telehealth platform connecting patients with specialized clinicians for virtual consultations and digital prescriptions.",
    challenge: "Patients faced significant usability hurdles with confusing video interfaces and prescription management flows, especially on mobile devices.",
    solution: "Conducted 30+ patient user interviews and designed accessible, high-contrast UI flows in Figma with step-by-step video check-in and large readable typography.",
    results: [
      "94% patient satisfaction rating post-launch",
      "92% reduction in customer support tickets related to scheduling",
      "Full WCAG AAA accessibility compliance across all patient journeys",
    ],
    techStack: ["Figma", "UI/UX Design", "Design Systems", "User Research", "Tailwind CSS"],
    liveUrl: "https://example.com/demo/pulsehealth",
    githubUrl: "https://github.com",
    featured: false,
    sortOrder: 4,
  },
];

// =============================================================================
// 4. 5 Services
// =============================================================================
const SERVICES = [
  {
    slug: "custom-website-design",
    title: "Custom Website Design",
    iconName: "Palette",
    shortDesc: "Beautiful, user-friendly website designs that reflect your brand and help you connect with your audience.",
    description: "Every brand has a unique story. I design bespoke web interfaces that establish credibility, captivate visitors, and convert them into loyal clients.",
    ctaText: "Discuss Your Project",
    ctaHref: "/contact?service=custom-website-design",
    deliverables: [
      "Custom responsive layouts for desktop, tablet, and mobile",
      "Brand identity alignment & typography selection",
      "Figma design files and interactive design prototypes",
      "Design system components and asset handoff",
    ],
    timeline: "1 - 2 Weeks",
    popular: true,
    sortOrder: 1,
  },
  {
    slug: "website-development",
    title: "Website Development",
    iconName: "Code",
    shortDesc: "Modern, responsive websites built with React, Next.js, HTML, CSS, and JavaScript. I focus on clean code, performance, and usability.",
    description: "I translate designs into fast, accessible, and SEO-optimized code. From landing pages to multi-page corporate portals, your website will be lightning-fast and easy to maintain.",
    ctaText: "Build My Website",
    ctaHref: "/contact?service=website-development",
    deliverables: [
      "Next.js App Router or modern React architecture",
      "Semantic HTML5, CSS3, and Tailwind CSS styling",
      "100/100 Core Web Vitals performance benchmarks",
      "Cross-browser testing & mobile responsiveness",
    ],
    timeline: "2 - 4 Weeks",
    popular: true,
    sortOrder: 2,
  },
  {
    slug: "web-application-development",
    title: "Web Application Development",
    iconName: "LayoutDashboard",
    shortDesc: "Custom web applications and interactive dashboards designed to support your business needs and simplify everyday tasks.",
    description: "Need something beyond a brochure website? I architect dynamic web applications with stateful interfaces, role-based authentication, and seamless database connectivity.",
    ctaText: "Start Application",
    ctaHref: "/contact?service=web-application-development",
    deliverables: [
      "Interactive dashboards with data tables and Recharts",
      "Secure authentication flows with role-based permissions",
      "RESTful API design and PostgreSQL database schemas",
      "Optimistic UI updates and asynchronous data caching",
    ],
    timeline: "3 - 6 Weeks",
    popular: true,
    sortOrder: 3,
  },
  {
    slug: "ui-ux-design-systems",
    title: "UI/UX Design & Design Systems",
    iconName: "Layers",
    shortDesc: "Consistent, scalable design systems and intuitive user experiences that make your digital products easier to use and maintain.",
    description: "Fragmented UI components slow down product teams. I construct robust Figma design systems with auto-layout, light/dark variables, and documented guidelines.",
    ctaText: "Scale My Design",
    ctaHref: "/contact?service=ui-ux-design-systems",
    deliverables: [
      "Component library with auto-layout and variant states",
      "Color token architecture synced to Tailwind CSS",
      "Interactive Figma prototype simulating complete user flows",
      "Handoff documentation and engineer walkthrough session",
    ],
    timeline: "2 - 3 Weeks",
    popular: false,
    sortOrder: 4,
  },
  {
    slug: "website-redesign",
    title: "Website Redesign",
    iconName: "RefreshCw",
    shortDesc: "Give your existing website a fresh look with improved layouts, better usability, and a modern design.",
    description: "Is your website feeling outdated or underperforming? I revamp legacy sites with modern aesthetics, updated technology stacks, and improved conversion funnels.",
    ctaText: "Improve My Website",
    ctaHref: "/contact?service=website-redesign",
    deliverables: [
      "Comprehensive UX & performance audit of current site",
      "Modernized visual design and refreshed typography",
      "Faster load speeds and mobile-optimized layouts",
      "Zero-downtime migration and launch support",
    ],
    timeline: "2 - 3 Weeks",
    popular: false,
    sortOrder: 5,
  },
];

// =============================================================================
// 5. 6 Customer Testimonials
// =============================================================================
const TESTIMONIALS = [
  {
    customerName: "Marcus Vance",
    customerEmail: "marcus@finflowtreasury.com",
    avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
    rating: 5,
    message: "pixelCraftStudio is an exceptional digital development and UI design studio. The quality of their code, clear communication, and dedication to delivering a polished product made our project a complete success.",
    isApproved: true,
  },
  {
    customerName: "Elena Rostova",
    customerEmail: "elena@neocommerce.com",
    avatarUrl: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=200&q=80",
    rating: 5,
    message: "Working with pixelCraftStudio on our website redesign completely transformed our business. The layout is beautiful, page speeds are blazing fast, and our customer engagement skyrocketed.",
    isApproved: true,
  },
  {
    customerName: "David Chen",
    customerEmail: "david@echolabsai.com",
    avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
    rating: 5,
    message: "I purchased pixelCraftStudio's SaaS template and it saved our team months of development. The architecture is clean, the documentation is great, and their customer support is top tier.",
    isApproved: true,
  },
  {
    customerName: "Sophia Reynolds",
    customerEmail: "sophia@auracreative.com",
    avatarUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80",
    rating: 5,
    message: "The Apex Design System Figma UI Kit is hands down the best investment our studio made this year. Every token is auto-layout ready, structured cleanly, and shaved weeks off our client deliverables.",
    isApproved: true,
  },
  {
    customerName: "Alex Thorne",
    customerEmail: "alex@pulsehealth.com",
    avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80",
    rating: 5,
    message: "pixelCraftStudio delivered our real-time telemetry dashboard with phenomenal speed and architecture. Page loads are under 400ms, charts are silky smooth, and the TypeScript structure is a joy to extend.",
    isApproved: true,
  },
  {
    customerName: "Amara Patel",
    customerEmail: "amara@nexusgrowth.com",
    avatarUrl: "https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?auto=format&fit=crop&w=200&q=80",
    rating: 5,
    message: "From the initial wireframes to production release, the dedication to visual polish and conversion optimization was remarkable. Our website conversion rate surged by 42% in our very first launch month.",
    isApproved: true,
  },
];

// =============================================================================
// 6. 6 Studio FAQs
// =============================================================================
const FAQS = [
  {
    question: "1. What services do you offer?",
    answer: "I offer custom website design, website development, web application development, UI/UX design, and website redesign services. I also create and sell digital products, including website templates, Next.js templates, admin dashboard templates, Figma UI kits, and graphic design templates.",
    category: "Services",
    sortOrder: 1,
  },
  {
    question: "2. What technologies do you use?",
    answer: "I work with React, Next.js, Node.js, HTML, CSS, and JavaScript. I choose the right tools based on the needs and goals of each project.",
    category: "Technology",
    sortOrder: 2,
  },
  {
    question: "3. Can I customize the digital products I purchase?",
    answer: "Yes, customization depends on the product and its license. Product pages will explain what is included, how the files can be used, and which changes you can make. Please review the license before purchasing.",
    category: "Products",
    sortOrder: 3,
  },
  {
    question: "4. How do I purchase and receive a digital product?",
    answer: "Choose a product, review its details, and complete the checkout process. After successful payment, you’ll receive access to your purchased files through the delivery method described on the product page.",
    category: "Products",
    sortOrder: 4,
  },
  {
    question: "5. How much does a custom website cost?",
    answer: "The cost depends on the project’s size, design requirements, features, and complexity. Contact me with your goals and requirements, and I’ll discuss the scope, timeline, and pricing with you before work begins.",
    category: "Pricing",
    sortOrder: 5,
  },
  {
    question: "6. How can I start a project with you?",
    answer: "Simply contact me through the contact page and share a few details about your project, goals, and expected timeline. I’ll review your requirements and get back to you to discuss the next steps.",
    category: "Process",
    sortOrder: 6,
  },
];

// =============================================================================
// Idempotent Seeder Runner
// =============================================================================
async function seedDatabase(): Promise<void> {
  console.log("\n🌱 [PixelCraftStudio Seeder] Starting idempotent database population...\n");

  try {
    // 1. Seed Categories (Upsert by slug)
    console.log("📁 Seeding 5 Product Categories...");
    const categoryMap = new Map<string, string>();
    for (const cat of CATEGORIES) {
      const record = await prisma.category.upsert({
        where: { slug: cat.slug },
        update: {
          name: cat.name,
          description: cat.description,
          isActive: true,
        },
        create: {
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          isActive: true,
        },
      });
      categoryMap.set(cat.slug, record.id);
    }
    console.log(`   ✅ 5 categories upserted.`);

    // 2. Seed Super Admin (Idempotent: update if exists, create if not)
    console.log("\n👑 Seeding Default Super Administrator...");
    const adminEmail = (process.env.SUPER_ADMIN_EMAIL || "admin@pixelcraftstudio.com").toLowerCase().trim();
    const adminName = process.env.SUPER_ADMIN_NAME || "Studio Superadmin";
    const adminPassword = process.env.SUPER_ADMIN_PASSWORD || "AdminPassword123!";

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(adminPassword, salt);

    const superAdmin = await prisma.admin.upsert({
      where: { email: adminEmail },
      update: {
        name: adminName,
        role: AdminRole.SUPER_ADMIN,
        isActive: true,
        passwordHash, // Keeps password synced to .env
      },
      create: {
        name: adminName,
        email: adminEmail,
        passwordHash,
        role: AdminRole.SUPER_ADMIN,
        isActive: true,
      },
    });
    console.log(`   ✅ Super Admin verified: ${superAdmin.email}`);

    // 3. Seed 6 Products (Upsert by slug)
    console.log("\n📦 Seeding 6 Digital Products...");
    for (const prod of PRODUCTS) {
      const categoryId = categoryMap.get(prod.categorySlug);
      if (!categoryId) {
        console.warn(`   ⚠️ Warning: Category "${prod.categorySlug}" not found for product "${prod.slug}".`);
        continue;
      }

      const { categorySlug: _, ...prodData } = prod;

      await prisma.product.upsert({
        where: { slug: prod.slug },
        update: {
          ...prodData,
          categoryId,
          deletedAt: null,
          isActive: true,
        },
        create: {
          ...prodData,
          categoryId,
          deletedAt: null,
          isActive: true,
        },
      });
    }
    console.log(`   ✅ 6 products upserted.`);

    // 4. Seed 4 Portfolio Projects (Upsert by slug)
    console.log("\n🎨 Seeding 4 Portfolio Projects...");
    for (const proj of PROJECTS) {
      await prisma.project.upsert({
        where: { slug: proj.slug },
        update: {
          title: proj.title,
          client: proj.client,
          category: proj.category,
          year: proj.year,
          image: proj.image,
          summary: proj.summary,
          challenge: proj.challenge,
          solution: proj.solution,
          results: proj.results,
          techStack: proj.techStack,
          liveUrl: proj.liveUrl,
          githubUrl: proj.githubUrl,
          featured: proj.featured,
          sortOrder: proj.sortOrder,
          isActive: true,
        },
        create: {
          slug: proj.slug,
          title: proj.title,
          client: proj.client,
          category: proj.category,
          year: proj.year,
          image: proj.image,
          summary: proj.summary,
          challenge: proj.challenge,
          solution: proj.solution,
          results: proj.results,
          techStack: proj.techStack,
          liveUrl: proj.liveUrl,
          githubUrl: proj.githubUrl,
          featured: proj.featured,
          sortOrder: proj.sortOrder,
          isActive: true,
        },
      });
    }
    console.log(`   ✅ 4 portfolio projects upserted.`);

    // 5. Seed 5 Services (Upsert by slug)
    console.log("\n⚡ Seeding 5 Studio Services...");
    for (const srv of SERVICES) {
      await prisma.service.upsert({
        where: { slug: srv.slug },
        update: {
          title: srv.title,
          iconName: srv.iconName,
          shortDesc: srv.shortDesc,
          description: srv.description,
          ctaText: srv.ctaText,
          ctaHref: srv.ctaHref,
          deliverables: srv.deliverables,
          timeline: srv.timeline,
          popular: srv.popular,
          sortOrder: srv.sortOrder,
          isActive: true,
        },
        create: {
          slug: srv.slug,
          title: srv.title,
          iconName: srv.iconName,
          shortDesc: srv.shortDesc,
          description: srv.description,
          ctaText: srv.ctaText,
          ctaHref: srv.ctaHref,
          deliverables: srv.deliverables,
          timeline: srv.timeline,
          popular: srv.popular,
          sortOrder: srv.sortOrder,
          isActive: true,
        },
      });
    }
    console.log(`   ✅ 5 services upserted.`);

    // 6. Seed 6 Testimonials (Idempotent check-before-create)
    console.log("\n💬 Seeding 6 Client Testimonials...");
    for (const test of TESTIMONIALS) {
      const existing = await prisma.testimonial.findFirst({
        where: { customerName: test.customerName },
      });

      if (existing) {
        await prisma.testimonial.update({
          where: { id: existing.id },
          data: {
            customerEmail: test.customerEmail,
            avatarUrl: test.avatarUrl,
            rating: test.rating,
            message: test.message,
            isApproved: true,
          },
        });
      } else {
        await prisma.testimonial.create({
          data: test,
        });
      }
    }
    console.log(`   ✅ 6 testimonials upserted.`);

    // 7. Seed 6 FAQs (Idempotent check-before-create by question)
    console.log("\n❓ Seeding 6 Studio FAQs...");
    for (const faq of FAQS) {
      const existing = await prisma.faq.findFirst({
        where: { question: faq.question },
      });

      if (existing) {
        await prisma.faq.update({
          where: { id: existing.id },
          data: {
            answer: faq.answer,
            category: faq.category,
            sortOrder: faq.sortOrder,
            isActive: true,
          },
        });
      } else {
        await prisma.faq.create({
          data: faq,
        });
      }
    }
    console.log(`   ✅ 6 FAQs upserted.`);

    console.log("\n=======================================================");
    console.log("🎉 [SUCCESS] Complete database seed executed cleanly!");
    console.log("   - 5 Categories");
    console.log("   - 6 Products");
    console.log("   - 4 Portfolio Projects");
    console.log("   - 5 Services");
    console.log("   - 6 Testimonials (All Approved)");
    console.log("   - 6 Studio FAQs");
    console.log("   - 1 Super Administrator");
    console.log("=======================================================\n");

    process.exit(0);
  } catch (error) {
    console.error("❌ Database seeding failed:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

seedDatabase();
