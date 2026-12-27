/**
 * User Trips Routes (Authenticated - scoped to req.user.id)
 * GET    /api/trips
 * GET    /api/trips/:id
 * POST   /api/trips
 * PUT    /api/trips/:id
 * DELETE /api/trips/:id
 */
const express = require('express');
const { z } = require('zod');
const { getSupabaseAdmin } = require('../config/supabase');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler, isUUID } = require('../utils/helpers');

const router = express.Router();

const tripSchema = z.object({
  destination_id: z.string().uuid().optional().nullable().or(z.literal('')),
  destination_name: z.string().trim().min(2, 'Destination name is required.').max(120),
  title: z.string().trim().min(2, 'Trip title is required.').max(140).optional(),
  travel_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Please enter a valid travel date (YYYY-MM-DD).'),
  num_days: z.coerce.number().int().min(1, 'Travel days must be at least 1.').max(365),
  num_people: z.coerce.number().int().min(1, 'Number of people must be at least 1.').max(100),
  estimated_budget: z.coerce.number().min(0, 'Budget cannot be negative.').max(100000000),
  status: z.enum(['planned', 'ongoing', 'completed', 'cancelled']).optional(),
  notes: z.string().trim().max(1000).optional(),
});

// All trip routes require authentication
router.use(requireAuth);

// GET /api/trips - List current user's trips with expense totals
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();

    const { data: trips, error } = await supabase
      .from('trips')
      .select(`
        id, user_id, destination_id, destination_name, title,
        travel_date, num_days, num_people, estimated_budget,
        status, notes, created_at, updated_at,
        destinations ( id, name, slug, image_url, city, state, country )
      `)
      .eq('user_id', req.user.id)
      .order('travel_date', { ascending: true });

    if (error) throw error;

    // Aggregate expenses per trip
    const { data: expenses, error: expErr } = await supabase
      .from('expenses')
      .select('id, trip_id, amount')
      .eq('user_id', req.user.id);

    if (expErr) throw expErr;

    const spentMap = {};
    const countMap = {};
    (expenses || []).forEach((e) => {
      spentMap[e.trip_id] = (spentMap[e.trip_id] || 0) + Number(e.amount || 0);
      countMap[e.trip_id] = (countMap[e.trip_id] || 0) + 1;
    });

    const enriched = (trips || []).map((trip) => ({
      ...trip,
      total_spent: Number((spentMap[trip.id] || 0).toFixed(2)),
      expense_count: countMap[trip.id] || 0,
    }));

    return res.json({
      success: true,
      trips: enriched,
    });
  })
);

// GET /api/trips/:id - Single trip with its expenses (owner only)
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!isUUID(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid trip ID.' });
    }

    const supabase = getSupabaseAdmin();
    const { data: trip, error } = await supabase
      .from('trips')
      .select(`
        id, user_id, destination_id, destination_name, title,
        travel_date, num_days, num_people, estimated_budget,
        status, notes, created_at, updated_at,
        destinations ( id, name, slug, image_url, city, state, country )
      `)
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (error) throw error;
    if (!trip) {
      return res.status(404).json({ success: false, message: 'Trip not found.' });
    }

    const { data: expenses, error: expErr } = await supabase
      .from('expenses')
      .select('id, trip_id, category, title, amount, expense_date, notes, created_at')
      .eq('trip_id', trip.id)
      .eq('user_id', req.user.id)
      .order('expense_date', { ascending: false });

    if (expErr) throw expErr;

    const total_spent = (expenses || []).reduce((sum, e) => sum + Number(e.amount || 0), 0);

    return res.json({
      success: true,
      trip: { ...trip, total_spent: Number(total_spent.toFixed(2)) },
      expenses: expenses || [],
    });
  })
);

// POST /api/trips - Create a new trip
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = tripSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const payload = parsed.data;
    const supabase = getSupabaseAdmin();

    const destination_id = payload.destination_id ? payload.destination_id : null;
    const title = payload.title || `${payload.destination_name} Trip (${payload.num_days} Days)`;

    const { data, error } = await supabase
      .from('trips')
      .insert({
        user_id: req.user.id,
        destination_id,
        destination_name: payload.destination_name,
        title,
        travel_date: payload.travel_date,
        num_days: payload.num_days,
        num_people: payload.num_people,
        estimated_budget: payload.estimated_budget,
        status: payload.status || 'planned',
        notes: payload.notes || '',
      })
      .select()
      .single();

    if (error) throw error;

    return res.status(201).json({
      success: true,
      message: 'Trip saved successfully!',
      trip: { ...data, total_spent: 0, expense_count: 0 },
    });
  })
);

// PUT /api/trips/:id - Update own trip
router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!isUUID(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid trip ID.' });
    }

    const parsed = tripSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const supabase = getSupabaseAdmin();
    const updates = { ...parsed.data };
    if (updates.destination_id === '') updates.destination_id = null;

    const { data, error } = await supabase
      .from('trips')
      .update(updates)
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ success: false, message: 'Trip not found or access denied.' });
    }

    return res.json({
      success: true,
      message: 'Trip updated successfully!',
      trip: data,
    });
  })
);

// DELETE /api/trips/:id - Delete own trip (cascades expenses)
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!isUUID(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid trip ID.' });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('trips')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select('id')
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ success: false, message: 'Trip not found or access denied.' });
    }

    return res.json({
      success: true,
      message: 'Trip deleted successfully.',
    });
  })
);

module.exports = router;
