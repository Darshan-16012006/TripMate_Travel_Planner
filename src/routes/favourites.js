/**
 * User Favourites Routes (Authenticated - scoped to req.user.id)
 * GET    /api/favourites
 * GET    /api/favourites/ids
 * POST   /api/favourites
 * DELETE /api/favourites/:destinationId
 */
const express = require('express');
const { getSupabaseAdmin } = require('../config/supabase');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler, isUUID } = require('../utils/helpers');

const router = express.Router();

router.use(requireAuth);

// GET /api/favourites - Full destination details of user's favourites
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('favourites')
      .select(`
        id, destination_id, created_at,
        destinations (
          id, name, slug, country, state, city, description, image_url,
          best_time_to_visit, tourist_attractions, estimated_budget,
          categories ( id, name, slug, icon )
        )
      `)
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return res.json({
      success: true,
      favourites: (data || []).filter((f) => f.destinations),
    });
  })
);

// GET /api/favourites/ids - Quick list of favourited destination IDs
router.get(
  '/ids',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('favourites')
      .select('destination_id')
      .eq('user_id', req.user.id);

    if (error) throw error;

    return res.json({
      success: true,
      ids: (data || []).map((row) => row.destination_id),
    });
  })
);

// POST /api/favourites { destination_id }
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const destinationId = String(req.body.destination_id || '').trim();
    if (!isUUID(destinationId)) {
      return res.status(400).json({ success: false, message: 'Invalid destination ID.' });
    }

    const supabase = getSupabaseAdmin();

    // Ensure destination exists
    const { data: dest } = await supabase
      .from('destinations')
      .select('id, name')
      .eq('id', destinationId)
      .maybeSingle();

    if (!dest) {
      return res.status(404).json({ success: false, message: 'Destination not found.' });
    }

    const { data, error } = await supabase
      .from('favourites')
      .upsert(
        { user_id: req.user.id, destination_id: destinationId },
        { onConflict: 'user_id,destination_id', ignoreDuplicates: true }
      )
      .select()
      .maybeSingle();

    if (error) throw error;

    return res.status(201).json({
      success: true,
      message: `${dest.name} added to favourites!`,
      favourite: data,
    });
  })
);

// DELETE /api/favourites/:destinationId
router.delete(
  '/:destinationId',
  asyncHandler(async (req, res) => {
    const destinationId = String(req.params.destinationId || '').trim();
    if (!isUUID(destinationId)) {
      return res.status(400).json({ success: false, message: 'Invalid destination ID.' });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from('favourites')
      .delete()
      .eq('user_id', req.user.id)
      .eq('destination_id', destinationId);

    if (error) throw error;

    return res.json({
      success: true,
      message: 'Removed from favourites.',
    });
  })
);

module.exports = router;
