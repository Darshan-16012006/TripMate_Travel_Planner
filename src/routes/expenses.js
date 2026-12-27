/**
 * User Expenses Routes (Authenticated - scoped to req.user.id)
 * GET    /api/expenses?trip_id=...
 * POST   /api/expenses
 * PUT    /api/expenses/:id
 * DELETE /api/expenses/:id
 */
const express = require('express');
const { z } = require('zod');
const { getSupabaseAdmin } = require('../config/supabase');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler, isUUID } = require('../utils/helpers');

const router = express.Router();

const expenseSchema = z.object({
  trip_id: z.string().uuid('Please select a valid trip.'),
  category: z.enum(['transport', 'accommodation', 'food', 'activities', 'shopping', 'other']),
  title: z.string().trim().min(1, 'Expense title is required.').max(120),
  amount: z.coerce.number().min(0.01, 'Amount must be greater than 0.').max(10000000),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Please enter a valid date (YYYY-MM-DD).').optional(),
  notes: z.string().trim().max(500).optional(),
});

router.use(requireAuth);

// GET /api/expenses?trip_id=
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    let query = supabase
      .from('expenses')
      .select(`
        id, trip_id, category, title, amount, expense_date, notes, created_at,
        trips ( id, title, destination_name )
      `)
      .eq('user_id', req.user.id)
      .order('expense_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (req.query.trip_id) {
      if (!isUUID(req.query.trip_id)) {
        return res.status(400).json({ success: false, message: 'Invalid trip ID.' });
      }
      query = query.eq('trip_id', req.query.trip_id);
    }

    const { data, error } = await query;
    if (error) throw error;

    return res.json({
      success: true,
      expenses: data || [],
    });
  })
);

// POST /api/expenses
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = expenseSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const supabase = getSupabaseAdmin();

    // Verify trip belongs to the current user
    const { data: trip, error: tripErr } = await supabase
      .from('trips')
      .select('id')
      .eq('id', parsed.data.trip_id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (tripErr) throw tripErr;
    if (!trip) {
      return res.status(404).json({
        success: false,
        message: 'Selected trip not found or access denied.',
      });
    }

    const expenseDate = parsed.data.expense_date || new Date().toISOString().split('T')[0];

    const { data, error } = await supabase
      .from('expenses')
      .insert({
        trip_id: parsed.data.trip_id,
        user_id: req.user.id,
        category: parsed.data.category,
        title: parsed.data.title,
        amount: parsed.data.amount,
        expense_date: expenseDate,
        notes: parsed.data.notes || '',
      })
      .select()
      .single();

    if (error) throw error;

    return res.status(201).json({
      success: true,
      message: 'Expense added successfully!',
      expense: data,
    });
  })
);

// PUT /api/expenses/:id
router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!isUUID(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid expense ID.' });
    }

    const parsed = expenseSchema.omit({ trip_id: true }).partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('expenses')
      .update(parsed.data)
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ success: false, message: 'Expense not found or access denied.' });
    }

    return res.json({
      success: true,
      message: 'Expense updated successfully!',
      expense: data,
    });
  })
);

// DELETE /api/expenses/:id
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!isUUID(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid expense ID.' });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('expenses')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select('id')
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ success: false, message: 'Expense not found or access denied.' });
    }

    return res.json({
      success: true,
      message: 'Expense deleted successfully.',
    });
  })
);

module.exports = router;
