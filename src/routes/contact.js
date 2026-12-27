/**
 * Contact Us Route (Public Submission)
 * POST /api/contact
 * Also exposes GET /api/dashboard/summary (Authenticated User Dashboard)
 */
const express = require('express');
const { z } = require('zod');
const { getSupabaseAdmin } = require('../config/supabase');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler, isValidContactNumber } = require('../utils/helpers');

const router = express.Router();

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100),
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
  contact_number: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || isValidContactNumber(val),
      'Contact number must be 10 digits if provided.'
    ),
  subject: z.string().trim().min(2, 'Subject must be at least 2 characters.').max(150),
  message: z.string().trim().min(5, 'Message must be at least 5 characters.').max(2000),
});

// POST /api/contact
router.post(
  '/contact',
  asyncHandler(async (req, res) => {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('contact_messages')
      .insert({
        name: parsed.data.name,
        email: parsed.data.email,
        contact_number: parsed.data.contact_number || null,
        subject: parsed.data.subject,
        message: parsed.data.message,
        status: 'new',
      })
      .select('id, created_at')
      .single();

    if (error) throw error;

    return res.status(201).json({
      success: true,
      message: 'Thank you for contacting TripMate! We will get back to you soon.',
      submission: data,
    });
  })
);

// GET /api/dashboard/summary (User Dashboard stats)
router.get(
  '/dashboard/summary',
  requireAuth,
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const userId = req.user.id;

    const [tripsRes, expensesRes, favsRes] = await Promise.all([
      supabase
        .from('trips')
        .select('id, title, destination_name, travel_date, num_days, num_people, estimated_budget, status')
        .eq('user_id', userId)
        .order('travel_date', { ascending: true }),
      supabase
        .from('expenses')
        .select('id, amount, category, title, expense_date, trip_id')
        .eq('user_id', userId)
        .order('expense_date', { ascending: false }),
      supabase
        .from('favourites')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId),
    ]);

    if (tripsRes.error) throw tripsRes.error;
    if (expensesRes.error) throw expensesRes.error;
    if (favsRes.error) throw favsRes.error;

    const trips = tripsRes.data || [];
    const expenses = expensesRes.data || [];
    const totalBudget = trips.reduce((sum, t) => sum + Number(t.estimated_budget || 0), 0);
    const totalSpent = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const today = new Date().toISOString().split('T')[0];
    const upcomingTrips = trips.filter((t) => t.travel_date >= today && t.status !== 'cancelled');

    return res.json({
      success: true,
      stats: {
        total_trips: trips.length,
        upcoming_trips: upcomingTrips.length,
        total_favourites: favsRes.count || 0,
        total_planned_budget: Number(totalBudget.toFixed(2)),
        total_spent: Number(totalSpent.toFixed(2)),
        total_expenses_count: expenses.length,
      },
      upcoming: upcomingTrips.slice(0, 5),
      recent_expenses: expenses.slice(0, 5),
    });
  })
);

module.exports = router;
