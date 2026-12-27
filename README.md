# TripMate – Smart Travel Planner

A clean, modern, beginner-friendly **Travel Planning & Management Web Application** built with **HTML, Tailwind CSS, JavaScript, Node.js, Express.js, Supabase PostgreSQL, and Supabase Storage** — ready for zero-config deployment on **Vercel** (no Vite required).

---

## Features

### For Users
- **Register & Login** with securely hashed passwords (`bcryptjs`) and HttpOnly JWT cookie sessions
- **Explore Destinations** with live search, category filters, and sorting
- **Destination Details** with full guide, top attractions, best time to visit, location, and estimated budget
- **Plan My Trip** one by one with destination, travel date, days, travelers, and auto-calculated budget
- **Budget Calculator** with style presets (Budget / Standard / Luxury), live breakdown bars, and print view
- **My Trips & Expenses** full CRUD (create, edit, delete trips + log & track trip expenses against budget)
- **My Favourites** bookmark and remove dream destinations
- **User Dashboard** with trip counts, upcoming itinerary, planned budget vs. total spent, and recent expenses
- **Contact Us** form persisted directly in Supabase PostgreSQL
- **Light / Dark Mode** toggle in the navbar (Sun/Moon icons, saved **only** in `localStorage`)

### For Admin
- Separate **Admin Dashboard** protected by server-side role-based authorization (`requireAdmin`)
- Live **Dashboard Statistics** (destinations, categories, users, trips, contact messages, planned budget)
- Full **Destinations CRUD** (Name, Country, State, City, Description, Best Time, Attractions, Budget, Category)
- **Upload & Replace Destination Images** directly to **Supabase Storage** (`destination-images` bucket)
- Newly added destinations appear automatically on the **Explore Destinations** & **Home** pages
- **Categories CRUD** (Add, Edit, Delete)
- View **Registered Users**
- View **All Users' Trips**
- View & manage **Contact Messages** (`new` / `read` / `replied` / delete)

### Security & Architecture
- Zero Supabase keys exposed in frontend code — all DB & Storage calls go through Express `/api/*` routes
- Passwords hashed with `bcryptjs` (cost 10)
- Sessions stored in `HttpOnly`, `SameSite=Lax`, `Secure` (production) JWT cookies — **no tokens or app data in `localStorage`**
- **Supabase Row Level Security (RLS)** enabled across all 7 tables
- User ownership enforced on every trip, expense, and favourite API endpoint
- Admin routes protected by `requireAdmin` middleware

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML5, Tailwind CSS (Play CDN), Vanilla JavaScript |
| Backend | Node.js, Express.js |
| Database | Supabase PostgreSQL (7 tables + RLS) |
| Image Storage | Supabase Storage (`destination-images` bucket) |
| Auth & Validation | `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `zod`, `multer` |
| Deployment | Vercel (`vercel.json` + serverless `api/index.js`) |

---

## Project Structure

```text
Travelism/
├── api/
│   └── index.js                # Vercel serverless Express entry point
├── public/
│   ├── css/style.css           # Smooth animations & custom styles
│   ├── images/placeholder.svg  # Safe image fallback SVG
│   ├── js/
│   │   ├── theme.js            # Light/Dark mode manager (LocalStorage theme only)
│   │   ├── api.js              # Fetch helper, toasts, confirm dialog, cards
│   │   ├── components.js       # Shared Navbar, Footer, Auth & Favourites helper
│   │   └── admin.js            # Admin Dashboard logic
│   ├── favicon.svg             # TripMate brand logo icon
│   ├── index.html              # Home Page
│   ├── explore.html            # Explore Destinations
│   ├── destination.html        # Destination Details
│   ├── plan-trip.html          # Plan My Trip
│   ├── budget-calculator.html  # Budget Calculator
│   ├── my-trips.html           # My Trips & Expense Tracker
│   ├── favourites.html         # My Favourites
│   ├── dashboard.html          # User Dashboard
│   ├── admin.html              # Admin Dashboard
│   ├── login.html              # Login Page
│   ├── register.html           # Registration Page
│   ├── contact.html            # Contact Us
│   ├── about.html              # About Us
│   ├── sitemap.xml             # SEO Sitemap
│   └── robots.txt              # SEO Robots file
├── scripts/
│   └── seed.js                 # Optional Node.js seed helper
├── src/
│   ├── config/
│   │   ├── env.js              # Environment config
│   │   └── supabase.js         # Server-side Supabase admin client
│   ├── middleware/
│   │   ├── auth.js             # JWT cookie auth & RBAC middleware
│   │   └── upload.js           # Multer memory image upload (4 MB max)
│   ├── routes/
│   │   ├── auth.js             # /api/auth/*
│   │   ├── destinations.js     # /api/categories, /api/destinations/*
│   │   ├── trips.js            # /api/trips/*
│   │   ├── expenses.js         # /api/expenses/*
│   │   ├── favourites.js       # /api/favourites/*
│   │   ├── contact.js          # /api/contact, /api/dashboard/summary
│   │   └── admin.js            # /api/admin/*
│   ├── utils/helpers.js        # Slugify, validation, sanitization helpers
│   └── app.js                  # Express app configuration
├── supabase/
│   └── schema.sql              # Complete SQL schema, RLS, Storage bucket & seed data
├── .env.example                # Environment variables template
├── .gitignore
├── package.json
├── server.js                   # Local development server
└── vercel.json                 # Vercel routing & security headers
```

---

## Step-by-Step Setup Guide

### 1. Set Up Supabase (Database + Storage)
1. Go to [supabase.com](https://supabase.com) and create a new project.
2. In your Supabase Dashboard, open **SQL Editor → New Query**.
3. Copy the entire contents of [`supabase/schema.sql`](./supabase/schema.sql) and click **Run**.
   This creates:
   - All **7 tables**: `users`, `categories`, `destinations`, `trips`, `expenses`, `favourites`, `contact_messages`
   - **Row Level Security (RLS)** policies on all tables
   - Public **Storage Bucket**: `destination-images`
   - **Default Admin Account** (`admin@gmail.com` / `Admin@123`, bcrypt-hashed)
   - **6 Categories** & **8 Sample Destinations** (`Goa`, `Manali`, `Jaipur`, `Mumbai`, `Kerala`, `Shimla`, `Udaipur`, `Darjeeling`)
4. Go to **Project Settings → API** and copy:
   - **Project URL** (`SUPABASE_URL`)
   - **service_role secret key** (`SUPABASE_SERVICE_ROLE_KEY`) — *keep this secret on the backend only!*

> **Note:** Check **Storage → Buckets** to verify that `destination-images` exists and is marked **Public**.

### 2. Configure Local Environment
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   *(On Windows PowerShell: `Copy-Item .env.example .env`)*
3. Fill in your Supabase credentials and a strong random `JWT_SECRET` in `.env`.
4. *(Optional)* You can also run `npm run seed` anytime to ensure admin, categories, sample destinations, and the storage bucket exist.

### 3. Run Locally
```bash
npm start
```
*(Or `npm run dev` with nodemon for auto-restart.)*

Open `http://localhost:3000` in your browser.

### 4. Default Admin Login
- **Email:** `admin@gmail.com`
- **Password:** `Admin@123`

> After logging in, admins are redirected automatically to `/admin`.

---

## Deploying to Vercel

1. Push this project to a **GitHub**, **GitLab**, or **Bitbucket** repository.
2. Go to [vercel.com](https://vercel.com) → **Add New Project** and import your repo.
3. Keep the Framework Preset as **Other** (no build command needed; static files are served from `public/` and API routes from `api/index.js`).
4. Add these **Environment Variables** in Vercel **Settings → Environment Variables**:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_STORAGE_BUCKET` = `destination-images`
   - `JWT_SECRET` (strong random 32+ character string)
   - `NODE_ENV` = `production`
5. Click **Deploy**!
6. After deployment, update the domain inside `public/sitemap.xml` and `public/robots.txt` to match your live Vercel URL.

---

## Database Tables Summary

1. **`users`** — Registered users & admin profiles (`role`: `user` | `admin`, `contact_number` max 10 digits, bcrypt `password_hash`)
2. **`categories`** — Travel categories (`Beach`, `Mountains`, `Heritage`, `City`, `Backwaters`, `Hill Station`)
3. **`destinations`** — Travel places managed by Admin with Supabase Storage image URLs
4. **`trips`** — User-created travel plans scoped by `user_id`
5. **`expenses`** — Per-trip expense items linked to `trips` and `users`
6. **`favourites`** — Bookmarked destinations (`UNIQUE(user_id, destination_id)`)
7. **`contact_messages`** — Contact Us submissions reviewed by Admin
