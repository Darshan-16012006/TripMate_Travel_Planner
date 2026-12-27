/**
 * TripMate – Express Application Setup
 * Shared between local server (server.js) and Vercel serverless entry (api/index.js).
 */
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');

const { assertRequiredEnv } = require('./config/env');
const { formatErrorResponse } = require('./utils/helpers');

const authRoutes = require('./routes/auth');
const destinationRoutes = require('./routes/destinations');
const tripRoutes = require('./routes/trips');
const expenseRoutes = require('./routes/expenses');
const favouriteRoutes = require('./routes/favourites');
const contactRoutes = require('./routes/contact');
const adminRoutes = require('./routes/admin');

assertRequiredEnv();

const app = express();

// Trust proxy headers on Vercel
app.set('trust proxy', 1);

// Security headers (relaxed CSP to allow Tailwind Play CDN, Google Fonts, Supabase Storage & Wikimedia images)
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());

// API Health Check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    app: 'TripMate – Smart Travel Planner',
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// Safe DB Connectivity & Table Check (exposes NO secrets)
app.get('/api/health/db', async (req, res) => {
  const { getSupabaseAdmin } = require('./config/supabase');
  const requiredTables = [
    'users',
    'categories',
    'destinations',
    'trips',
    'expenses',
    'favourites',
    'contact_messages',
  ];
  try {
    const supabase = getSupabaseAdmin();
    const results = {};
    for (const table of requiredTables) {
      const { count, error } = await supabase
        .from(table)
        .select('id', { count: 'exact', head: true });
      results[table] = error
        ? { ok: false, code: error.code || null, message: error.message }
        : { ok: true, count: count ?? 0 };
    }
    const allOk = Object.values(results).every((r) => r.ok);
    return res.status(allOk ? 200 : 503).json({
      success: allOk,
      message: allOk
        ? 'All Supabase tables are reachable and ready.'
        : 'One or more Supabase tables are missing. Run supabase/migrations/001_create_tripmate_schema.sql in Supabase SQL Editor.',
      tables: results,
    });
  } catch (err) {
    const { statusCode, message } = formatErrorResponse(err);
    return res.status(statusCode).json({ success: false, message });
  }
});

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api', destinationRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/favourites', favouriteRoutes);
app.use('/api', contactRoutes);
app.use('/api/admin', adminRoutes);

// 404 handler for unknown API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Static Frontend Assets (used when running locally via node server.js)
const publicDir = path.join(__dirname, '..', 'public');
app.use(express.static(publicDir, { extensions: ['html'] }));

// Clean Page Routes (matches vercel.json rewrites)
const pageRoutes = {
  '/': 'index.html',
  '/explore': 'explore.html',
  '/destination': 'destination.html',
  '/plan-trip': 'plan-trip.html',
  '/budget-calculator': 'budget-calculator.html',
  '/my-trips': 'my-trips.html',
  '/favourites': 'favourites.html',
  '/dashboard': 'dashboard.html',
  '/admin': 'admin.html',
  '/login': 'login.html',
  '/register': 'register.html',
  '/contact': 'contact.html',
  '/about': 'about.html',
};

Object.entries(pageRoutes).forEach(([route, file]) => {
  app.get(route, (req, res) => {
    res.sendFile(path.join(publicDir, file));
  });
});

// Friendly destination slug route (/destination/goa -> destination.html)
app.get('/destination/:slug', (req, res) => {
  res.sendFile(path.join(publicDir, 'destination.html'));
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('❌ TripMate Server Error:', err);
  const { statusCode, message } = formatErrorResponse(err);
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(statusCode).json({ success: false, message });
  }
  return res.status(statusCode).sendFile(path.join(publicDir, 'index.html'));
});

module.exports = app;
