/**
 * Admin Routes (Strictly Protected by requireAdmin)
 * GET    /api/admin/stats
 * POST   /api/admin/destinations            (multipart/form-data or JSON)
 * PUT    /api/admin/destinations/:id        (multipart/form-data or JSON, supports image replacement)
 * DELETE /api/admin/destinations/:id
 * POST   /api/admin/categories
 * PUT    /api/admin/categories/:id
 * DELETE /api/admin/categories/:id
 * GET    /api/admin/users
 * GET    /api/admin/trips
 * GET    /api/admin/messages
 * PATCH  /api/admin/messages/:id
 * DELETE /api/admin/messages/:id
 */
const express = require('express');
const { z } = require('zod');
const { env } = require('../config/env');
const { getSupabaseAdmin } = require('../config/supabase');
const { requireAdmin } = require('../middleware/auth');
const { handleImageUpload } = require('../middleware/upload');
const {
  asyncHandler,
  slugify,
  buildStorageFileName,
  normalizeAttractions,
  isUUID,
} = require('../utils/helpers');

const router = express.Router();

// Protect every admin route
router.use(requireAdmin);

const categorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters.').max(60),
  description: z.string().trim().max(300).optional(),
  icon: z.string().trim().max(40).optional(),
});

const destinationFieldsSchema = z.object({
  name: z.string().trim().min(2, 'Destination name is required.').max(120),
  country: z.string().trim().min(2, 'Country is required.').max(80),
  state: z.string().trim().min(2, 'State is required.').max(80),
  city: z.string().trim().min(2, 'City is required.').max(80),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(3000),
  best_time_to_visit: z.string().trim().min(2, 'Best time to visit is required.').max(120),
  tourist_attractions: z.string().trim().min(2, 'Please list at least one attraction.').max(1500),
  estimated_budget: z.coerce.number().min(0, 'Estimated budget must be 0 or greater.').max(100000000),
  category_id: z.string().uuid('Please select a valid category.'),
  image_url: z.string().trim().optional(),
});

async function uploadToSupabaseStorage(file) {
  const supabase = getSupabaseAdmin();
  const filePath = buildStorageFileName(file.originalname);

  const { error: uploadError } = await supabase.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .upload(filePath, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    });

  if (uploadError) {
    const err = new Error(`Image upload failed: ${uploadError.message}`);
    err.statusCode = 500;
    throw err;
  }

  const { data: publicUrlData } = supabase.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .getPublicUrl(filePath);

  return {
    image_url: publicUrlData.publicUrl,
    image_path: filePath,
  };
}

async function deleteFromSupabaseStorage(filePath) {
  if (!filePath) return;
  try {
    const supabase = getSupabaseAdmin();
    await supabase.storage.from(env.SUPABASE_STORAGE_BUCKET).remove([filePath]);
  } catch (err) {
    console.warn('Warning: could not delete old image from storage:', err.message);
  }
}

async function generateUniqueSlug(table, baseName, excludeId = null) {
  const supabase = getSupabaseAdmin();
  const baseSlug = slugify(baseName) || `item-${Date.now()}`;
  let candidate = baseSlug;
  let counter = 1;

  while (counter <= 20) {
    let query = supabase.from(table).select('id').eq('slug', candidate);
    if (excludeId) query = query.neq('id', excludeId);
    const { data } = await query.maybeSingle();
    if (!data) return candidate;
    counter += 1;
    candidate = `${baseSlug}-${counter}`;
  }
  return `${baseSlug}-${Date.now()}`;
}

// ------------------------------------------------------------
// GET /api/admin/stats
// ------------------------------------------------------------
router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();

    const [destRes, catRes, userRes, tripRes, msgRes, newMsgRes] = await Promise.all([
      supabase.from('destinations').select('id', { count: 'exact', head: true }),
      supabase.from('categories').select('id', { count: 'exact', head: true }),
      supabase.from('users').select('id', { count: 'exact', head: true }),
      supabase.from('trips').select('estimated_budget'),
      supabase.from('contact_messages').select('id', { count: 'exact', head: true }),
      supabase
        .from('contact_messages')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'new'),
    ]);

    if (destRes.error) throw destRes.error;
    if (catRes.error) throw catRes.error;
    if (userRes.error) throw userRes.error;
    if (tripRes.error) throw tripRes.error;
    if (msgRes.error) throw msgRes.error;

    const trips = tripRes.data || [];
    const totalPlannedBudget = trips.reduce((sum, t) => sum + Number(t.estimated_budget || 0), 0);

    return res.json({
      success: true,
      stats: {
        total_destinations: destRes.count || 0,
        total_categories: catRes.count || 0,
        total_users: userRes.count || 0,
        total_trips: trips.length,
        total_messages: msgRes.count || 0,
        unread_messages: newMsgRes.count || 0,
        total_planned_budget: Number(totalPlannedBudget.toFixed(2)),
      },
    });
  })
);

// ------------------------------------------------------------
// Destinations CRUD (with Supabase Storage Image Upload)
// ------------------------------------------------------------
router.post(
  '/destinations',
  handleImageUpload,
  asyncHandler(async (req, res) => {
    const parsed = destinationFieldsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    let image_url = parsed.data.image_url || '';
    let image_path = null;

    if (req.file) {
      const uploaded = await uploadToSupabaseStorage(req.file);
      image_url = uploaded.image_url;
      image_path = uploaded.image_path;
    }

    if (!image_url) {
      return res.status(400).json({
        success: false,
        message: 'Please upload a destination image (JPG, PNG, or WEBP) or provide a valid image URL.',
      });
    }

    const supabase = getSupabaseAdmin();
    const slug = await generateUniqueSlug('destinations', parsed.data.name);

    const { data, error } = await supabase
      .from('destinations')
      .insert({
        name: parsed.data.name,
        slug,
        country: parsed.data.country,
        state: parsed.data.state,
        city: parsed.data.city,
        description: parsed.data.description,
        image_url,
        image_path,
        best_time_to_visit: parsed.data.best_time_to_visit,
        tourist_attractions: normalizeAttractions(parsed.data.tourist_attractions),
        estimated_budget: parsed.data.estimated_budget,
        category_id: parsed.data.category_id,
        created_by: req.user.id,
      })
      .select(`
        id, name, slug, country, state, city, description, image_url, image_path,
        best_time_to_visit, tourist_attractions, estimated_budget, category_id, created_at,
        categories ( id, name, slug )
      `)
      .single();

    if (error) {
      if (image_path) await deleteFromSupabaseStorage(image_path);
      throw error;
    }

    return res.status(201).json({
      success: true,
      message: `${data.name} added successfully! It is now live on Explore Destinations.`,
      destination: data,
    });
  })
);

router.put(
  '/destinations/:id',
  handleImageUpload,
  asyncHandler(async (req, res) => {
    if (!isUUID(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid destination ID.' });
    }

    const parsed = destinationFieldsSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const supabase = getSupabaseAdmin();
    const { data: existing, error: fetchErr } = await supabase
      .from('destinations')
      .select('id, name, image_url, image_path')
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchErr) throw fetchErr;
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Destination not found.' });
    }

    const updates = { ...parsed.data };
    if (updates.tourist_attractions !== undefined) {
      updates.tourist_attractions = normalizeAttractions(updates.tourist_attractions);
    }
    if (updates.name && updates.name !== existing.name) {
      updates.slug = await generateUniqueSlug('destinations', updates.name, existing.id);
    }

    // If a new file is uploaded, replace old image in Supabase Storage
    let oldPathToDelete = null;
    if (req.file) {
      const uploaded = await uploadToSupabaseStorage(req.file);
      updates.image_url = uploaded.image_url;
      updates.image_path = uploaded.image_path;
      oldPathToDelete = existing.image_path;
    } else if (!updates.image_url) {
      delete updates.image_url;
    }

    const { data, error } = await supabase
      .from('destinations')
      .update(updates)
      .eq('id', req.params.id)
      .select(`
        id, name, slug, country, state, city, description, image_url, image_path,
        best_time_to_visit, tourist_attractions, estimated_budget, category_id, updated_at,
        categories ( id, name, slug )
      `)
      .single();

    if (error) throw error;

    if (oldPathToDelete) {
      await deleteFromSupabaseStorage(oldPathToDelete);
    }

    return res.json({
      success: true,
      message: `${data.name} updated successfully!`,
      destination: data,
    });
  })
);

router.delete(
  '/destinations/:id',
  asyncHandler(async (req, res) => {
    if (!isUUID(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid destination ID.' });
    }

    const supabase = getSupabaseAdmin();
    const { data: deleted, error } = await supabase
      .from('destinations')
      .delete()
      .eq('id', req.params.id)
      .select('id, name, image_path')
      .maybeSingle();

    if (error) throw error;
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Destination not found.' });
    }

    if (deleted.image_path) {
      await deleteFromSupabaseStorage(deleted.image_path);
    }

    return res.json({
      success: true,
      message: `${deleted.name} deleted successfully.`,
    });
  })
);

// ------------------------------------------------------------
// Categories CRUD
// ------------------------------------------------------------
router.post(
  '/categories',
  asyncHandler(async (req, res) => {
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const supabase = getSupabaseAdmin();
    const slug = await generateUniqueSlug('categories', parsed.data.name);

    const { data, error } = await supabase
      .from('categories')
      .insert({
        name: parsed.data.name,
        slug,
        description: parsed.data.description || '',
        icon: parsed.data.icon || 'compass',
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return res.status(409).json({
          success: false,
          message: 'A category with this name already exists.',
        });
      }
      throw error;
    }

    return res.status(201).json({
      success: true,
      message: `Category "${data.name}" created!`,
      category: data,
    });
  })
);

router.put(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    if (!isUUID(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid category ID.' });
    }

    const parsed = categorySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0].message,
      });
    }

    const supabase = getSupabaseAdmin();
    const updates = { ...parsed.data };
    if (updates.name) {
      updates.slug = await generateUniqueSlug('categories', updates.name, req.params.id);
    }

    const { data, error } = await supabase
      .from('categories')
      .update(updates)
      .eq('id', req.params.id)
      .select()
      .maybeSingle();

    if (error) {
      if (error.code === '23505') {
        return res.status(409).json({
          success: false,
          message: 'Another category already uses this name.',
        });
      }
      throw error;
    }
    if (!data) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    return res.json({
      success: true,
      message: 'Category updated successfully!',
      category: data,
    });
  })
);

router.delete(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    if (!isUUID(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid category ID.' });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('categories')
      .delete()
      .eq('id', req.params.id)
      .select('id, name')
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    return res.json({
      success: true,
      message: `Category "${data.name}" deleted.`,
    });
  })
);

// ------------------------------------------------------------
// View Registered Users
// ------------------------------------------------------------
router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('users')
      .select('id, username, name, email, contact_number, role, created_at')
      .order('created_at', { ascending: false });

    if (error) throw error;

    return res.json({
      success: true,
      users: data || [],
    });
  })
);

// ------------------------------------------------------------
// View All Users' Trips
// ------------------------------------------------------------
router.get(
  '/trips',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('trips')
      .select(`
        id, user_id, destination_name, title, travel_date,
        num_days, num_people, estimated_budget, status, notes, created_at,
        users ( id, username, name, email, contact_number )
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return res.json({
      success: true,
      trips: data || [],
    });
  })
);

// ------------------------------------------------------------
// Contact Messages Management
// ------------------------------------------------------------
router.get(
  '/messages',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('contact_messages')
      .select('id, name, email, contact_number, subject, message, status, created_at')
      .order('created_at', { ascending: false });

    if (error) throw error;

    return res.json({
      success: true,
      messages: data || [],
    });
  })
);

router.patch(
  '/messages/:id',
  asyncHandler(async (req, res) => {
    if (!isUUID(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid message ID.' });
    }
    const status = String(req.body.status || '').trim();
    if (!['new', 'read', 'replied'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('contact_messages')
      .update({ status })
      .eq('id', req.params.id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ success: false, message: 'Message not found.' });
    }

    return res.json({
      success: true,
      message: 'Message status updated.',
      data,
    });
  })
);

router.delete(
  '/messages/:id',
  asyncHandler(async (req, res) => {
    if (!isUUID(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid message ID.' });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('contact_messages')
      .delete()
      .eq('id', req.params.id)
      .select('id')
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ success: false, message: 'Message not found.' });
    }

    return res.json({
      success: true,
      message: 'Message deleted.',
    });
  })
);

module.exports = router;
