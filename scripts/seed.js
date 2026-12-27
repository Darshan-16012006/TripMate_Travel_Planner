/**
 * TripMate – Optional Node.js Seed Script
 * Run with: npm run seed
 * Safely ensures the default Admin account, categories, and 8 sample destinations exist.
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@gmail.com').toLowerCase().trim();
const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'admin').toLowerCase().trim();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@123';
const ADMIN_NAME = process.env.ADMIN_NAME || 'TripMate Admin';
const ADMIN_CONTACT = process.env.ADMIN_CONTACT || '9876543210';

const CATEGORIES = [
  { name: 'Beach', slug: 'beach', description: 'Sun-soaked coastlines, turquoise waters, and coastal vibes.', icon: 'umbrella' },
  { name: 'Mountains', slug: 'mountains', description: 'Snow-capped peaks, scenic valleys, and thrilling treks.', icon: 'mountain' },
  { name: 'Heritage', slug: 'heritage', description: 'Royal forts, ancient palaces, and rich cultural history.', icon: 'landmark' },
  { name: 'City', slug: 'city', description: 'Vibrant metros, iconic skylines, food, and nightlife.', icon: 'building' },
  { name: 'Backwaters', slug: 'backwaters', description: 'Serene lagoons, lush greenery, and traditional houseboats.', icon: 'waves' },
  { name: 'Hill Station', slug: 'hill-station', description: 'Misty hills, pine forests, and tea gardens for peaceful escapes.', icon: 'trees' },
];

const DESTINATIONS = [
  {
    name: 'Goa',
    slug: 'goa',
    country: 'India',
    state: 'Goa',
    city: 'Panaji',
    description: "Goa is India's premier beach paradise blending golden coastlines, Portuguese heritage, vibrant nightlife, and laid-back tropical charm. From serene South Goa sands to bustling North Goa shacks, it suits every kind of traveler.",
    image_url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Palolem_beach.jpg?width=1200',
    best_time_to_visit: 'November to February',
    tourist_attractions: 'Baga Beach, Calangute Beach, Basilica of Bom Jesus, Fort Aguada, Dudhsagar Falls, Palolem Beach',
    estimated_budget: 18000,
    category_slug: 'beach',
  },
  {
    name: 'Manali',
    slug: 'manali',
    country: 'India',
    state: 'Himachal Pradesh',
    city: 'Manali',
    description: 'Nestled in the Kullu Valley along the Beas River, Manali is a beloved Himalayan getaway known for snow-dusted peaks, pine forests, adventure sports, and cozy riverside cafes.',
    image_url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Manali_hillside_and_the_view_of_Himalayas.jpg?width=1200',
    best_time_to_visit: 'October to June',
    tourist_attractions: 'Solang Valley, Rohtang Pass, Hadimba Devi Temple, Old Manali, Atal Tunnel, Jogini Waterfall',
    estimated_budget: 16000,
    category_slug: 'mountains',
  },
  {
    name: 'Jaipur',
    slug: 'jaipur',
    country: 'India',
    state: 'Rajasthan',
    city: 'Jaipur',
    description: "Known as the Pink City, Jaipur captivates visitors with majestic hilltop forts, ornate palaces, vibrant bazaars, and timeless Rajasthani hospitality as part of India's famed Golden Triangle.",
    image_url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Hawa_Mahal_2011.jpg?width=1200',
    best_time_to_visit: 'October to March',
    tourist_attractions: 'Hawa Mahal, Amber Fort, City Palace, Jantar Mantar, Nahargarh Fort, Jal Mahal',
    estimated_budget: 14000,
    category_slug: 'heritage',
  },
  {
    name: 'Mumbai',
    slug: 'mumbai',
    country: 'India',
    state: 'Maharashtra',
    city: 'Mumbai',
    description: "India's energetic financial and entertainment capital stretches along the Arabian Sea. Experience colonial-era landmarks, legendary street food, sunset promenades, and Bollywood glamour.",
    image_url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Gateway_of_India.jpg?width=1200',
    best_time_to_visit: 'November to February',
    tourist_attractions: 'Gateway of India, Marine Drive, Elephanta Caves, Chhatrapati Shivaji Maharaj Terminus, Juhu Beach, Siddhivinayak Temple',
    estimated_budget: 17000,
    category_slug: 'city',
  },
  {
    name: 'Kerala',
    slug: 'kerala',
    country: 'India',
    state: 'Kerala',
    city: 'Alappuzha',
    description: "Celebrated as God's Own Country, Kerala enchants travelers with palm-fringed backwaters, emerald tea hills, tranquil houseboat cruises, Ayurvedic wellness, and flavourful coastal cuisine.",
    image_url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Alleppey.jpg?width=1200',
    best_time_to_visit: 'September to March',
    tourist_attractions: 'Alleppey Backwaters, Munnar Tea Gardens, Fort Kochi, Periyar Wildlife Sanctuary, Varkala Cliff, Kovalam Beach',
    estimated_budget: 22000,
    category_slug: 'backwaters',
  },
  {
    name: 'Shimla',
    slug: 'shimla',
    country: 'India',
    state: 'Himachal Pradesh',
    city: 'Shimla',
    description: 'Once the summer capital of British India, Shimla charms with heritage architecture, panoramic Himalayan ridges, cedar-scented walks, and a nostalgic ride on the UNESCO Kalka–Shimla toy train.',
    image_url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Christ_Church,_Shimla.jpg?width=1200',
    best_time_to_visit: 'March to June & December to January',
    tourist_attractions: 'The Ridge, Mall Road, Jakhoo Temple, Kufri, Christ Church, Chadwick Falls',
    estimated_budget: 13500,
    category_slug: 'hill-station',
  },
  {
    name: 'Udaipur',
    slug: 'udaipur',
    country: 'India',
    state: 'Rajasthan',
    city: 'Udaipur',
    description: 'The City of Lakes radiates romance and royal grandeur with shimmering water reflections, marble palaces, narrow heritage lanes, and unforgettable sunset boat rides on Lake Pichola.',
    image_url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Lake_Pichola_Udaipur.jpg?width=1200',
    best_time_to_visit: 'September to March',
    tourist_attractions: 'City Palace, Lake Pichola, Jag Mandir, Fateh Sagar Lake, Saheliyon Ki Bari, Monsoon Palace',
    estimated_budget: 16500,
    category_slug: 'heritage',
  },
  {
    name: 'Darjeeling',
    slug: 'darjeeling',
    country: 'India',
    state: 'West Bengal',
    city: 'Darjeeling',
    description: 'Perched high in the Eastern Himalayas, Darjeeling is famous worldwide for its aromatic tea estates, golden sunrises over Mount Kanchenjunga, Buddhist monasteries, and the iconic Himalayan Railway.',
    image_url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Happy_Valley_Tea_Estate.jpg?width=1200',
    best_time_to_visit: 'April to June & October to December',
    tourist_attractions: 'Tiger Hill, Batasia Loop, Darjeeling Himalayan Railway, Happy Valley Tea Estate, Peace Pagoda, Padmaja Naidu Zoo',
    estimated_budget: 15000,
    category_slug: 'hill-station',
  },
];

async function runSeed() {
  console.log('🌱 Starting TripMate database seed...');

  // 1. Ensure Admin User
  const { data: existingAdmin } = await supabase
    .from('users')
    .select('id, username, email')
    .eq('username', ADMIN_USERNAME)
    .maybeSingle();

  let adminId = existingAdmin?.id || null;

  if (!existingAdmin) {
    const password_hash = await bcrypt.hash(ADMIN_PASSWORD, 10);
    const { data: insertedAdmin, error: adminErr } = await supabase
      .from('users')
      .insert({
        username: ADMIN_USERNAME,
        name: ADMIN_NAME,
        email: ADMIN_EMAIL,
        contact_number: ADMIN_CONTACT,
        password_hash,
        role: 'admin',
      })
      .select('id')
      .single();

    if (adminErr) throw adminErr;
    adminId = insertedAdmin.id;
    console.log(`✅ Admin created: @${ADMIN_USERNAME} (${ADMIN_EMAIL})`);
  } else {
    console.log(`ℹ️  Admin already exists: @${ADMIN_USERNAME} (${ADMIN_EMAIL})`);
  }

  // 2. Ensure Categories
  const { error: catErr } = await supabase
    .from('categories')
    .upsert(CATEGORIES, { onConflict: 'slug', ignoreDuplicates: true });
  if (catErr) throw catErr;

  const { data: allCats, error: fetchCatErr } = await supabase
    .from('categories')
    .select('id, slug');
  if (fetchCatErr) throw fetchCatErr;

  const catMap = Object.fromEntries(allCats.map((c) => [c.slug, c.id]));
  console.log(`✅ Categories ensured (${allCats.length})`);

  // 3. Ensure Destinations
  const destinationRows = DESTINATIONS.map(({ category_slug, ...rest }) => ({
    ...rest,
    category_id: catMap[category_slug] || null,
    created_by: adminId,
  }));

  const { error: destErr } = await supabase
    .from('destinations')
    .upsert(destinationRows, { onConflict: 'slug', ignoreDuplicates: true });
  if (destErr) throw destErr;
  console.log('✅ Sample destinations ensured (8)');

  // 4. Ensure Storage Bucket
  const bucketName = process.env.SUPABASE_STORAGE_BUCKET || 'destination-images';
  const { data: buckets } = await supabase.storage.listBuckets();
  const exists = (buckets || []).some((b) => b.name === bucketName);
  if (!exists) {
    const { error: bucketErr } = await supabase.storage.createBucket(bucketName, { public: true });
    if (bucketErr) console.warn('⚠️  Could not auto-create bucket:', bucketErr.message);
    else console.log(`✅ Storage bucket created: ${bucketName}`);
  } else {
    console.log(`ℹ️  Storage bucket exists: ${bucketName}`);
  }

  console.log('🎉 TripMate seed complete!');
}

runSeed().catch((err) => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
