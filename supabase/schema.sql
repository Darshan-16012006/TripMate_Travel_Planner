-- ============================================================
-- TripMate – Smart Travel Planner
-- Supabase PostgreSQL Database Schema + RLS + Storage + Seed
-- Run this entire script in Supabase Dashboard -> SQL Editor
-- ============================================================

-- Enable pgcrypto for UUID generation and bcrypt password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------
-- Helper: Auto-update updated_at column
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------
-- 1. Users / Profiles Table
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL CHECK (username ~ '^[a-z0-9_.-]{3,30}$'),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  email TEXT NOT NULL,
  contact_number VARCHAR(10) NOT NULL CHECK (contact_number ~ '^[0-9]{10}$'),
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower ON public.users (lower(username));
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users (lower(email));
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users (role);

-- ------------------------------------------------------------
-- 2. Categories Table
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (char_length(trim(name)) >= 2),
  slug TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  icon TEXT DEFAULT 'compass',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_categories_slug ON public.categories (slug);

-- ------------------------------------------------------------
-- 3. Destinations Table
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.destinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  slug TEXT NOT NULL UNIQUE,
  country TEXT NOT NULL DEFAULT 'India',
  state TEXT NOT NULL,
  city TEXT NOT NULL,
  description TEXT NOT NULL,
  image_url TEXT NOT NULL,
  image_path TEXT DEFAULT NULL,
  best_time_to_visit TEXT NOT NULL,
  tourist_attractions TEXT NOT NULL,
  estimated_budget NUMERIC(10, 2) NOT NULL CHECK (estimated_budget >= 0),
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_destinations_slug ON public.destinations (slug);
CREATE INDEX IF NOT EXISTS idx_destinations_category ON public.destinations (category_id);
CREATE INDEX IF NOT EXISTS idx_destinations_country_state ON public.destinations (country, state);

DROP TRIGGER IF EXISTS trg_destinations_updated_at ON public.destinations;
CREATE TRIGGER trg_destinations_updated_at
  BEFORE UPDATE ON public.destinations
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------
-- 4. Trips Table
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  destination_id UUID REFERENCES public.destinations(id) ON DELETE SET NULL,
  destination_name TEXT NOT NULL,
  title TEXT NOT NULL,
  travel_date DATE NOT NULL,
  num_days INTEGER NOT NULL CHECK (num_days >= 1 AND num_days <= 365),
  num_people INTEGER NOT NULL CHECK (num_people >= 1 AND num_people <= 100),
  estimated_budget NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (estimated_budget >= 0),
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'ongoing', 'completed', 'cancelled')),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trips_user_id ON public.trips (user_id);
CREATE INDEX IF NOT EXISTS idx_trips_destination_id ON public.trips (destination_id);
CREATE INDEX IF NOT EXISTS idx_trips_travel_date ON public.trips (travel_date);

DROP TRIGGER IF EXISTS trg_trips_updated_at ON public.trips;
CREATE TRIGGER trg_trips_updated_at
  BEFORE UPDATE ON public.trips
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------
-- 5. Expenses Table
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('transport', 'accommodation', 'food', 'activities', 'shopping', 'other')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 1),
  amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expenses_trip_id ON public.expenses (trip_id);
CREATE INDEX IF NOT EXISTS idx_expenses_user_id ON public.expenses (user_id);

-- ------------------------------------------------------------
-- 6. Favourites Table
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.favourites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  destination_id UUID NOT NULL REFERENCES public.destinations(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_user_destination_favourite UNIQUE (user_id, destination_id)
);

CREATE INDEX IF NOT EXISTS idx_favourites_user_id ON public.favourites (user_id);
CREATE INDEX IF NOT EXISTS idx_favourites_destination_id ON public.favourites (destination_id);

-- ------------------------------------------------------------
-- 7. Contact Messages Table
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  email TEXT NOT NULL,
  contact_number VARCHAR(10) DEFAULT NULL CHECK (contact_number IS NULL OR contact_number ~ '^[0-9]{10}$'),
  subject TEXT NOT NULL CHECK (char_length(trim(subject)) >= 2),
  message TEXT NOT NULL CHECK (char_length(trim(message)) >= 5),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'replied')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_status ON public.contact_messages (status);
CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at ON public.contact_messages (created_at DESC);

-- ============================================================
-- Row Level Security (RLS) Policies
-- ============================================================
-- NOTE: The Express backend authenticates users via HttpOnly JWT
-- cookies and uses SUPABASE_SERVICE_ROLE_KEY strictly on the server
-- while enforcing user ownership & admin role checks in middleware.
-- These RLS policies protect direct Supabase REST API access with
-- the anon/authenticated keys (defense in depth).

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favourites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Users: users can read/update only their own record (if using Supabase Auth JWT)
DROP POLICY IF EXISTS "users_select_own" ON public.users;
CREATE POLICY "users_select_own" ON public.users
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "users_update_own" ON public.users;
CREATE POLICY "users_update_own" ON public.users
  FOR UPDATE USING (auth.uid() = id);

-- Categories: publicly readable; writes handled via Admin backend (service_role)
DROP POLICY IF EXISTS "categories_public_read" ON public.categories;
CREATE POLICY "categories_public_read" ON public.categories
  FOR SELECT USING (true);

-- Destinations: publicly readable; writes handled via Admin backend (service_role)
DROP POLICY IF EXISTS "destinations_public_read" ON public.destinations;
CREATE POLICY "destinations_public_read" ON public.destinations
  FOR SELECT USING (true);

-- Trips: strictly scoped to owner
DROP POLICY IF EXISTS "trips_select_own" ON public.trips;
CREATE POLICY "trips_select_own" ON public.trips
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "trips_insert_own" ON public.trips;
CREATE POLICY "trips_insert_own" ON public.trips
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "trips_update_own" ON public.trips;
CREATE POLICY "trips_update_own" ON public.trips
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "trips_delete_own" ON public.trips;
CREATE POLICY "trips_delete_own" ON public.trips
  FOR DELETE USING (auth.uid() = user_id);

-- Expenses: strictly scoped to owner
DROP POLICY IF EXISTS "expenses_select_own" ON public.expenses;
CREATE POLICY "expenses_select_own" ON public.expenses
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "expenses_insert_own" ON public.expenses;
CREATE POLICY "expenses_insert_own" ON public.expenses
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "expenses_update_own" ON public.expenses;
CREATE POLICY "expenses_update_own" ON public.expenses
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "expenses_delete_own" ON public.expenses;
CREATE POLICY "expenses_delete_own" ON public.expenses
  FOR DELETE USING (auth.uid() = user_id);

-- Favourites: strictly scoped to owner
DROP POLICY IF EXISTS "favourites_select_own" ON public.favourites;
CREATE POLICY "favourites_select_own" ON public.favourites
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "favourites_insert_own" ON public.favourites;
CREATE POLICY "favourites_insert_own" ON public.favourites
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "favourites_delete_own" ON public.favourites;
CREATE POLICY "favourites_delete_own" ON public.favourites
  FOR DELETE USING (auth.uid() = user_id);

-- Contact Messages: public insert allowed; reading/updating restricted to admin/service_role
DROP POLICY IF EXISTS "contact_messages_public_insert" ON public.contact_messages;
CREATE POLICY "contact_messages_public_insert" ON public.contact_messages
  FOR INSERT WITH CHECK (true);

-- ============================================================
-- Supabase Storage Bucket for Destination Images
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('destination-images', 'destination-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "destination_images_public_read" ON storage.objects;
CREATE POLICY "destination_images_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'destination-images');

-- ============================================================
-- Seed Default Admin Account (admin@gmail.com / Admin@123)
-- Password is securely hashed with bcrypt (cost factor 10)
-- ============================================================
INSERT INTO public.users (username, name, email, contact_number, password_hash, role)
SELECT
  'admin',
  'TripMate Admin',
  'admin@gmail.com',
  '9876543210',
  crypt('Admin@123', gen_salt('bf', 10)),
  'admin'
WHERE NOT EXISTS (
  SELECT 1 FROM public.users WHERE lower(username) = 'admin'
);

-- ============================================================
-- Seed Default Categories
-- ============================================================
INSERT INTO public.categories (name, slug, description, icon) VALUES
  ('Beach', 'beach', 'Sun-soaked coastlines, turquoise waters, and coastal vibes.', 'umbrella'),
  ('Mountains', 'mountains', 'Snow-capped peaks, scenic valleys, and thrilling treks.', 'mountain'),
  ('Heritage', 'heritage', 'Royal forts, ancient palaces, and rich cultural history.', 'landmark'),
  ('City', 'city', 'Vibrant metros, iconic skylines, food, and nightlife.', 'building'),
  ('Backwaters', 'backwaters', 'Serene lagoons, lush greenery, and traditional houseboats.', 'waves'),
  ('Hill Station', 'hill-station', 'Misty hills, pine forests, and tea gardens for peaceful escapes.', 'trees')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- Seed 8 Sample Indian Destinations
-- ============================================================
INSERT INTO public.destinations (
  name, slug, country, state, city, description, image_url,
  best_time_to_visit, tourist_attractions, estimated_budget, category_id, created_by
)
SELECT
  v.name,
  v.slug,
  v.country,
  v.state,
  v.city,
  v.description,
  v.image_url,
  v.best_time_to_visit,
  v.tourist_attractions,
  v.estimated_budget,
  c.id,
  u.id
FROM (VALUES
  (
    'Goa',
    'goa',
    'India',
    'Goa',
    'Panaji',
    'Goa is India''s premier beach paradise blending golden coastlines, Portuguese heritage, vibrant nightlife, and laid-back tropical charm. From serene South Goa sands to bustling North Goa shacks, it suits every kind of traveler.',
    'https://commons.wikimedia.org/wiki/Special:FilePath/Palolem_beach.jpg?width=1200',
    'November to February',
    'Baga Beach, Calangute Beach, Basilica of Bom Jesus, Fort Aguada, Dudhsagar Falls, Palolem Beach',
    18000.00,
    'beach'
  ),
  (
    'Manali',
    'manali',
    'India',
    'Himachal Pradesh',
    'Manali',
    'Nestled in the Kullu Valley along the Beas River, Manali is a beloved Himalayan getaway known for snow-dusted peaks, pine forests, adventure sports, and cozy riverside cafes.',
    'https://commons.wikimedia.org/wiki/Special:FilePath/Manali_hillside_and_the_view_of_Himalayas.jpg?width=1200',
    'October to June',
    'Solang Valley, Rohtang Pass, Hadimba Devi Temple, Old Manali, Atal Tunnel, Jogini Waterfall',
    16000.00,
    'mountains'
  ),
  (
    'Jaipur',
    'jaipur',
    'India',
    'Rajasthan',
    'Jaipur',
    'Known as the Pink City, Jaipur captivates visitors with majestic hilltop forts, ornate palaces, vibrant bazaars, and timeless Rajasthani hospitality as part of India''s famed Golden Triangle.',
    'https://commons.wikimedia.org/wiki/Special:FilePath/Hawa_Mahal_2011.jpg?width=1200',
    'October to March',
    'Hawa Mahal, Amber Fort, City Palace, Jantar Mantar, Nahargarh Fort, Jal Mahal',
    14000.00,
    'heritage'
  ),
  (
    'Mumbai',
    'mumbai',
    'India',
    'Maharashtra',
    'Mumbai',
    'India''s energetic financial and entertainment capital stretches along the Arabian Sea. Experience colonial-era landmarks, legendary street food, sunset promenades, and Bollywood glamour.',
    'https://commons.wikimedia.org/wiki/Special:FilePath/Gateway_of_India.jpg?width=1200',
    'November to February',
    'Gateway of India, Marine Drive, Elephanta Caves, Chhatrapati Shivaji Maharaj Terminus, Juhu Beach, Siddhivinayak Temple',
    17000.00,
    'city'
  ),
  (
    'Kerala',
    'kerala',
    'India',
    'Kerala',
    'Alappuzha',
    'Celebrated as God''s Own Country, Kerala enchants travelers with palm-fringed backwaters, emerald tea hills, tranquil houseboat cruises, Ayurvedic wellness, and flavourful coastal cuisine.',
    'https://commons.wikimedia.org/wiki/Special:FilePath/Alleppey.jpg?width=1200',
    'September to March',
    'Alleppey Backwaters, Munnar Tea Gardens, Fort Kochi, Periyar Wildlife Sanctuary, Varkala Cliff, Kovalam Beach',
    22000.00,
    'backwaters'
  ),
  (
    'Shimla',
    'shimla',
    'India',
    'Himachal Pradesh',
    'Shimla',
    'Once the summer capital of British India, Shimla charms with heritage architecture, panoramic Himalayan ridges, cedar-scented walks, and a nostalgic ride on the UNESCO Kalka–Shimla toy train.',
    'https://commons.wikimedia.org/wiki/Special:FilePath/Christ_Church,_Shimla.jpg?width=1200',
    'March to June & December to January',
    'The Ridge, Mall Road, Jakhoo Temple, Kufri, Christ Church, Chadwick Falls',
    13500.00,
    'hill-station'
  ),
  (
    'Udaipur',
    'udaipur',
    'India',
    'Rajasthan',
    'Udaipur',
    'The City of Lakes radiates romance and royal grandeur with shimmering water reflections, marble palaces, narrow heritage lanes, and unforgettable sunset boat rides on Lake Pichola.',
    'https://commons.wikimedia.org/wiki/Special:FilePath/Lake_Pichola_Udaipur.jpg?width=1200',
    'September to March',
    'City Palace, Lake Pichola, Jag Mandir, Fateh Sagar Lake, Saheliyon Ki Bari, Monsoon Palace',
    16500.00,
    'heritage'
  ),
  (
    'Darjeeling',
    'darjeeling',
    'India',
    'West Bengal',
    'Darjeeling',
    'Perched high in the Eastern Himalayas, Darjeeling is famous worldwide for its aromatic tea estates, golden sunrises over Mount Kanchenjunga, Buddhist monasteries, and the iconic Himalayan Railway.',
    'https://commons.wikimedia.org/wiki/Special:FilePath/Happy_Valley_Tea_Estate.jpg?width=1200',
    'April to June & October to December',
    'Tiger Hill, Batasia Loop, Darjeeling Himalayan Railway, Happy Valley Tea Estate, Peace Pagoda, Padmaja Naidu Zoo',
    15000.00,
    'hill-station'
  )
) AS v(
  name, slug, country, state, city, description, image_url,
  best_time_to_visit, tourist_attractions, estimated_budget, category_slug
)
LEFT JOIN public.categories c ON c.slug = v.category_slug
LEFT JOIN public.users u ON u.email = 'admin@gmail.com' AND u.role = 'admin'
ON CONFLICT (slug) DO NOTHING;

-- Refresh PostgREST API schema cache immediately
NOTIFY pgrst, 'reload schema';
