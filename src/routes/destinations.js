/**
 * Public Categories & Destinations Routes
 * GET /api/categories
 * GET /api/destinations
 * GET /api/destinations/:identifier (supports UUID or slug)
 */
const express = require('express');
const { getSupabaseAdmin } = require('../config/supabase');
const { asyncHandler, isUUID } = require('../utils/helpers');

const router = express.Router();

// GET /api/categories
router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('categories')
      .select('id, name, slug, description, icon, created_at')
      .order('name', { ascending: true });

    if (error) throw error;

    return res.json({
      success: true,
      categories: data || [],
    });
  })
);

// GET /api/destinations?search=&category=&limit=&sort=
router.get(
  '/destinations',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const search = String(req.query.search || '').trim();
    const category = String(req.query.category || '').trim();
    const sort = String(req.query.sort || 'newest').trim();
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 100);

    let query = supabase
      .from('destinations')
      .select(`
        id, name, slug, country, state, city, description, image_url,
        best_time_to_visit, tourist_attractions, estimated_budget,
        category_id, created_at, updated_at,
        categories ( id, name, slug, icon )
      `);

    // Filter by category (accepts UUID or slug)
    if (category && category !== 'all') {
      if (isUUID(category)) {
        query = query.eq('category_id', category);
      } else {
        const { data: catRow } = await supabase
          .from('categories')
          .select('id')
          .eq('slug', category.toLowerCase())
          .maybeSingle();

        if (!catRow) {
          return res.json({ success: true, destinations: [] });
        }
        query = query.eq('category_id', catRow.id);
      }
    }

    // Search across name, city, state, country, description, attractions
    if (search) {
      const safe = search.replace(/[%_,()]/g, ' ').trim();
      if (safe) {
        query = query.or(
          `name.ilike.%${safe}%,city.ilike.%${safe}%,state.ilike.%${safe}%,country.ilike.%${safe}%,description.ilike.%${safe}%,tourist_attractions.ilike.%${safe}%`
        );
      }
    }

    // Sorting
    if (sort === 'budget_asc') {
      query = query.order('estimated_budget', { ascending: true });
    } else if (sort === 'budget_desc') {
      query = query.order('estimated_budget', { ascending: false });
    } else if (sort === 'name_asc') {
      query = query.order('name', { ascending: true });
    } else {
      query = query.order('created_at', { ascending: false });
    }

    query = query.limit(limit);

    const { data, error } = await query;
    if (error) throw error;

    return res.json({
      success: true,
      destinations: data || [],
    });
  })
);

// GET /api/destinations/:identifier
router.get(
  '/destinations/:identifier',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const identifier = String(req.params.identifier || '').trim();

    let query = supabase
      .from('destinations')
      .select(`
        id, name, slug, country, state, city, description, image_url,
        best_time_to_visit, tourist_attractions, estimated_budget,
        category_id, created_at, updated_at,
        categories ( id, name, slug, icon )
      `);

    if (isUUID(identifier)) {
      query = query.eq('id', identifier);
    } else {
      query = query.eq('slug', identifier.toLowerCase());
    }

    const { data, error } = await query.maybeSingle();
    if (error) throw error;

    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Destination not found.',
      });
    }

    return res.json({
      success: true,
      destination: data,
    });
  })
);

module.exports = router;
