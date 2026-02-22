const express = require('express');
const router = express.Router();
const supabase = require('../supabaseClient');
const { verifySupabaseToken } = require('../middleware/auth');

function generateInviteToken() {
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `TS-${Date.now()}-${rand}`;
}

// Auth verification (returns user info)
router.post('/auth/verify', async (req, res) => {
  try {
    const token = req.body.accessToken || req.headers.authorization && req.headers.authorization.split(' ')[1];
    if (!token) return res.status(400).json({ error: 'Missing token' });
    const { data, error } = await supabase.auth.getUser(token);
    if (error) return res.status(401).json({ error: 'Invalid token' });
    res.json({ user: data.user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'verify error' });
  }
});

// Store Owner Login
router.post('/auth/login', async (req, res) => {
  console.log('🔐 POST /auth/login received');
  console.log('📦 Body:', JSON.stringify({ ...req.body, password: '***' }, null, 2));
  try {
    const { email, publicId, password } = req.body;
    
    if (!password) {
      return res.status(400).json({ error: 'Password is required' });
    }
    
    if (!email && !publicId) {
      return res.status(400).json({ error: 'Email or Store ID is required' });
    }
    
    // Query store by email or slug (publicId)
    let query = supabase.from('stores').select('*');
    if (email) {
      query = query.eq('email', email);
    } else {
      query = query.eq('slug', publicId);
    }
    
    const { data: stores, error } = await query;
    
    if (error) {
      console.error('❌ Database error:', error);
      throw error;
    }
    
    if (!stores || stores.length === 0) {
      console.log('❌ No store found');
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const store = stores[0];
    console.log('✅ Store found:', { id: store.id, name: store.name, email: store.email });
    
    // Check if store has a password set
    if (!store.password) {
      console.log('⚠️ Store has no password set');
      return res.status(401).json({ error: 'Password not configured for this store. Please contact support.' });
    }
    
    // Compare password (in production, this should use bcrypt)
    // For now using simple comparison - YOU SHOULD IMPLEMENT BCRYPT IN PRODUCTION
    const bcrypt = require('bcrypt');
    const passwordMatch = await bcrypt.compare(password, store.password);
    
    if (!passwordMatch) {
      console.log('❌ Password mismatch');
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    console.log('✅ Login successful');
    
    // Remove password from response
    const { password: _, ...storeData } = store;
    
    res.json({ 
      success: true,
      store: storeData,
      message: 'Login successful'
    });
  } catch (err) {
    console.error('❌ POST /auth/login error:', err.message);
    console.error('Stack:', err.stack);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

// Stores (temporarily allow unauthenticated creation for initial persistence setup)
router.get('/stores', async (req, res) => {
  try {
    const { data, error } = await supabase.from('stores').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ stores: data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not fetch stores' });
  }
});

router.post('/stores', async (req, res) => {
  console.log('📥 POST /stores received')
  console.log('📦 Body:', JSON.stringify({ ...req.body, password: req.body.password ? '***' : undefined }, null, 2))
  console.log('🔧 Headers:', JSON.stringify(req.headers, null, 2))
  try {
    const store = req.body;
    // If an authenticated user exists attach owner_id, else leave null
    if (!store.name) {
      console.error('❌ Missing store name')
      return res.status(400).json({ error: 'Missing store name' });
    }
    
    // Hash password if provided
    if (store.password) {
      const bcrypt = require('bcrypt');
      const saltRounds = 10;
      store.password = await bcrypt.hash(store.password, saltRounds);
      console.log('🔒 Password hashed');
    }
    
    console.log('💾 Inserting to Supabase:', { ...store, password: store.password ? '***' : undefined })
    const { data, error } = await supabase.from('stores').insert(store).select().single();
    if (error) {
      console.error('❌ Supabase error:', error)
      throw error;
    }
    console.log('✅ Store created:', { ...data, password: undefined })
    
    // Remove password from response
    const { password: _, ...storeData } = data;
    res.json({ store: storeData });
  } catch (err) {
    console.error('❌ POST /stores error:', err.message)
    console.error('Stack:', err.stack)
    res.status(500).json({ error: 'Could not create store' });
  }
});

router.patch('/stores/:id', async (req, res) => {
  console.log(`📝 PATCH /stores/${req.params.id}`)
  console.log('📦 Updates:', JSON.stringify({ ...req.body, password: req.body.password ? '***MASKED***' : undefined, currentPassword: req.body.currentPassword ? '***MASKED***' : undefined }, null, 2))
  try {
    const { id } = req.params;
    const { currentPassword, password, ...updates } = req.body;
    
    // If password is being updated, verify current password first
    if (password) {
      if (!currentPassword) {
        return res.status(400).json({ error: 'Current password is required to set a new password' });
      }
      
      // Fetch the current store
      const { data: store, error: fetchError } = await supabase.from('stores').select('password').eq('id', id).single();
      if (fetchError) {
        console.error('❌ Error fetching store:', fetchError);
        return res.status(404).json({ error: 'Store not found' });
      }
      
      // Verify current password
      const passwordMatch = await bcrypt.compare(currentPassword, store.password);
      if (!passwordMatch) {
        console.log('❌ Current password incorrect');
        return res.status(401).json({ error: 'Current password is incorrect' });
      }
      
      // Hash new password
      console.log('🔐 Hashing new password...')
      const hashedPassword = await bcrypt.hash(password, 10);
      updates.password = hashedPassword;
    }
    
    const { data, error } = await supabase.from('stores').update(updates).eq('id', id).select().single();
    if (error) {
      console.error('❌ Supabase error:', error)
      throw error;
    }
    
    // Remove password from response
    if (data.password) {
      delete data.password;
    }
    
    console.log('✅ Store updated:', data)
    res.json({ store: data });
  } catch (err) {
    console.error('❌ PATCH /stores error:', err.message)
    res.status(500).json({ error: 'Could not update store' });
  }
});

router.delete('/stores/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { error } = await supabase.from('stores').delete().eq('id', id);
    if (error) throw error;
    res.json({ deleted: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not delete store' });
  }
});

// Products
router.get('/products', async (req, res) => {
  console.log('📥 GET /products', req.query)
  try {
    let query = supabase.from('products').select('*');
    if (req.query.store_id) {
      query = query.eq('store_id', req.query.store_id);
    }
    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) throw error;
    console.log(`✅ Found ${data.length} products`)
    res.json({ products: data });
  } catch (err) {
    console.error('❌ GET /products error:', err.message);
    res.status(500).json({ error: 'Could not fetch products' });
  }
});

router.post('/products', async (req, res) => {
  console.log('📥 POST /products')
  console.log('📦 Body:', JSON.stringify(req.body, null, 2))
  try {
    const product = req.body;
    if (!product.title) return res.status(400).json({ error: 'Product title is required' });
    if (!product.store_id) return res.status(400).json({ error: 'Store ID is required' });
    
    // Check for duplicate SKU if provided
    if (product.sku) {
      const { data: existing, error: checkError } = await supabase
        .from('products')
        .select('id, sku')
        .eq('store_id', product.store_id)
        .eq('sku', product.sku)
        .maybeSingle();
      
      if (checkError) {
        console.error('❌ Error checking for duplicate SKU:', checkError);
      } else if (existing) {
        console.log('❌ Duplicate SKU found:', existing.sku);
        return res.status(400).json({ error: `A product with SKU "${product.sku}" already exists` });
      }
    }
    
    console.log('💾 Inserting product to Supabase...')
    const { data, error } = await supabase.from('products').insert(product).select().single();
    if (error) {
      console.error('❌ Supabase error (full):', JSON.stringify(error, null, 2))
      console.error('❌ Supabase error.message:', error.message)
      console.error('❌ Supabase error.details:', error.details)
      console.error('❌ Supabase error.hint:', error.hint)
      console.error('❌ Supabase error.code:', error.code)
      // Return more specific error message
      const errorMsg = error.message || error.details || error.hint || 'Could not create product';
      return res.status(500).json({ error: errorMsg });
    }
    console.log('✅ Product created:', data)
    res.json({ product: data });
  } catch (err) {
    console.error('❌ POST /products error:', err.message);
    console.error('Stack:', err.stack);
    res.status(500).json({ error: err.message || 'Could not create product' });
  }
});

router.patch('/products/:id', async (req, res) => {
  console.log(`📝 PATCH /products/${req.params.id}`)
  console.log('📦 Updates:', JSON.stringify(req.body, null, 2))
  try {
    const { id } = req.params;
    const updates = req.body;
    const { data, error } = await supabase.from('products').update(updates).eq('id', id).select().single();
    if (error) {
      console.error('❌ Supabase error:', error)
      throw error;
    }
    console.log('✅ Product updated:', data)
    res.json({ product: data });
  } catch (err) {
    console.error('❌ PATCH /products error:', err.message);
    res.status(500).json({ error: 'Could not update product' });
  }
});

router.delete('/products/:id', async (req, res) => {
  console.log(`🗑️ DELETE /products/${req.params.id}`)
  try {
    const { id } = req.params;
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) {
      console.error('❌ Supabase error:', error)
      throw error;
    }
    console.log('✅ Product deleted')
    res.json({ deleted: true });
  } catch (err) {
    console.error('❌ DELETE /products error:', err.message);
    res.status(500).json({ error: 'Could not delete product' });
  }
});

// Invitations
router.post('/invitations', verifySupabaseToken, async (req, res) => {
  try {
    const { email, name } = req.body;
    if (!email || !name) return res.status(400).json({ error: 'Missing email or name' });
    const token = generateInviteToken();
    const inviteUrl = `${process.env.BACKEND_ORIGIN || req.protocol + '://' + req.get('host')}/?invite=${token}`;
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const payload = {
      id: token,
      token,
      email,
      name,
      owner_id: req.user.id,
      status: 'Pending',
      invite_url: inviteUrl,
      expires_at: expiresAt
    };
    const { data, error } = await supabase.from('invitations').insert(payload).select().single();
    if (error) throw error;
    res.json({ invitation: data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not create invitation' });
  }
});

router.get('/invitations', async (req, res) => {
  try {
    const { data, error } = await supabase.from('invitations').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ invitations: data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not fetch invitations' });
  }
});

router.delete('/invitations/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { error } = await supabase.from('invitations').delete().eq('id', id);
    if (error) throw error;
    res.json({ deleted: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not delete invitation' });
  }
});

// Validate invitation token (public)
router.get('/invitations/validate/:token', async (req, res) => {
  try {
    const token = req.params.token;
    const { data: invite, error: fetchErr } = await supabase.from('invitations').select('*').eq('id', token).single();
    if (fetchErr || !invite) return res.status(404).json({ valid: false, error: 'Invitation not found' });

    const now = new Date();
    const expiresAt = invite.expires_at ? new Date(invite.expires_at) : null;
    if (expiresAt && expiresAt < now) {
      // Mark expired if not already
      if (invite.status !== 'Expired') {
        await supabase.from('invitations').update({ status: 'Expired' }).eq('id', token);
      }
      return res.json({ valid: false, reason: 'expired' });
    }

    if (invite.status === 'Accepted') {
      return res.json({ valid: false, reason: 'already_accepted', invitation: invite });
    }

    res.json({ valid: true, invitation: invite });
  } catch (err) {
    console.error(err);
    res.status(500).json({ valid: false, error: 'Validation error' });
  }
});

// Accept invitation (optional auth). If authenticated, a store can be auto-created and linked.
router.post('/invitations/accept', async (req, res) => {
  try {
    const { token, store } = req.body;
    if (!token) return res.status(400).json({ error: 'Missing token' });

    const { data: invite } = await supabase.from('invitations').select('*').eq('id', token).single();
    if (!invite) return res.status(404).json({ error: 'Invitation not found' });

    const now = new Date();
    const expiresAt = invite.expires_at ? new Date(invite.expires_at) : null;
    if (expiresAt && expiresAt < now) {
      await supabase.from('invitations').update({ status: 'Expired' }).eq('id', token);
      return res.status(410).json({ error: 'Invitation expired' });
    }

    // Try to resolve an authenticated user from Authorization header (optional)
    let acceptedBy = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const accessToken = authHeader.split(' ')[1];
      const { data: authData, error: authErr } = await supabase.auth.getUser(accessToken);
      if (!authErr && authData?.user) {
        acceptedBy = authData.user.id;
      }
    }

    // If store payload is provided and the acceptor is authenticated, create a store for them
    let createdStore = null;
    if (store && acceptedBy) {
      const toInsert = Object.assign({}, store, { owner_id: acceptedBy });
      const { data: storeData, error: storeErr } = await supabase.from('stores').insert(toInsert).select().single();
      if (storeErr) {
        console.error('store create error', storeErr);
        return res.status(500).json({ error: 'Could not create store' });
      }
      createdStore = storeData;
    }

    // Update invitation record as accepted
    const updates = {
      status: 'Accepted',
      accepted_at: new Date().toISOString(),
      accepted_by: acceptedBy || null
    };
    if (createdStore) updates.accepted_store_id = createdStore.id;

    const { data: updatedInvite, error: updateErr } = await supabase.from('invitations').update(updates).eq('id', token).select().single();
    if (updateErr) {
      console.error('invite update error', updateErr);
      return res.status(500).json({ error: 'Could not update invitation' });
    }

    res.json({ accepted: true, invitation: updatedInvite, createdStore });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Accept error' });
  }
});

// Orders
router.post('/orders', verifySupabaseToken, async (req, res) => {
  try {
    const order = req.body;
    order.owner_id = req.user.id;
    const { data, error } = await supabase.from('orders').insert(order).select().single();
    if (error) throw error;
    res.json({ order: data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not create order' });
  }
});

router.get('/orders', verifySupabaseToken, async (req, res) => {
  try {
    const owner_id = req.user.id;
    const { data, error } = await supabase.from('orders').select('*').eq('owner_id', owner_id).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ orders: data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not fetch orders' });
  }
});

// ============================================
// DELIVERY HUB ROUTES
// ============================================

// Get all delivery jobs for a store
router.get('/delivery/jobs', async (req, res) => {
  console.log('📦 GET /delivery/jobs');
  try {
    const { store_id, status } = req.query;
    let query = supabase.from('delivery_jobs').select('*, assigned_contractor:contractors(*)');
    
    if (store_id) {
      query = query.eq('store_id', store_id);
    }
    if (status) {
      query = query.eq('status', status);
    }
    
    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) throw error;
    
    console.log(`✅ Found ${data.length} delivery jobs`);
    res.json({ jobs: data });
  } catch (err) {
    console.error('❌ GET /delivery/jobs error:', err.message);
    res.status(500).json({ error: 'Could not fetch delivery jobs' });
  }
});

// Create a new delivery job
router.post('/delivery/jobs', async (req, res) => {
  console.log('📦 POST /delivery/jobs');
  console.log('📦 Body:', JSON.stringify(req.body, null, 2));
  try {
    const job = req.body;
    const { data, error } = await supabase
      .from('delivery_jobs')
      .insert(job)
      .select()
      .single();
    
    if (error) throw error;
    
    console.log('✅ Delivery job created:', data.id);
    res.json({ job: data });
  } catch (err) {
    console.error('❌ POST /delivery/jobs error:', err.message);
    res.status(500).json({ error: 'Could not create delivery job' });
  }
});

// Update delivery job status
router.patch('/delivery/jobs/:id', async (req, res) => {
  console.log(`📦 PATCH /delivery/jobs/${req.params.id}`);
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Add timestamp for status changes
    const now = new Date().toISOString();
    if (updates.status === 'accepted') updates.accepted_at = now;
    if (updates.status === 'picked-up') updates.picked_up_at = now;
    if (updates.status === 'delivered') updates.delivered_at = now;
    if (updates.status === 'cancelled') updates.cancelled_at = now;
    
    const { data, error } = await supabase
      .from('delivery_jobs')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    
    console.log('✅ Delivery job updated');
    res.json({ job: data });
  } catch (err) {
    console.error('❌ PATCH /delivery/jobs error:', err.message);
    res.status(500).json({ error: 'Could not update delivery job' });
  }
});

// Get all contractors
router.get('/delivery/contractors', async (req, res) => {
  console.log('👥 GET /delivery/contractors');
  try {
    const { availability_status } = req.query;
    let query = supabase.from('contractors').select('*');
    
    if (availability_status) {
      query = query.eq('availability_status', availability_status);
    }
    
    const { data, error } = await query.order('rating', { ascending: false });
    if (error) throw error;
    
    console.log(`✅ Found ${data.length} contractors`);
    res.json({ contractors: data });
  } catch (err) {
    console.error('❌ GET /delivery/contractors error:', err.message);
    res.status(500).json({ error: 'Could not fetch contractors' });
  }
});

// Register a new contractor
router.post('/delivery/contractors', async (req, res) => {
  console.log('👥 POST /delivery/contractors');
  try {
    const contractor = req.body;
    const { data, error } = await supabase
      .from('contractors')
      .insert(contractor)
      .select()
      .single();
    
    if (error) throw error;
    
    console.log('✅ Contractor registered:', data.id);
    res.json({ contractor: data });
  } catch (err) {
    console.error('❌ POST /delivery/contractors error:', err.message);
    res.status(500).json({ error: 'Could not register contractor' });
  }
});

// Update contractor status/location
router.patch('/delivery/contractors/:id', async (req, res) => {
  console.log(`👥 PATCH /delivery/contractors/${req.params.id}`);
  try {
    const { id } = req.params;
    const updates = req.body;
    
    const { data, error } = await supabase
      .from('contractors')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    
    console.log('✅ Contractor updated');
    res.json({ contractor: data });
  } catch (err) {
    console.error('❌ PATCH /delivery/contractors error:', err.message);
    res.status(500).json({ error: 'Could not update contractor' });
  }
});

// Create job offer (send to contractor)
router.post('/delivery/job-offers', async (req, res) => {
  console.log('📤 POST /delivery/job-offers');
  try {
    const offer = {
      ...req.body,
      expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString() // 5 minutes
    };
    
    const { data, error } = await supabase
      .from('delivery_job_offers')
      .insert(offer)
      .select()
      .single();
    
    if (error) throw error;
    
    console.log('✅ Job offer created:', data.id);
    res.json({ offer: data });
  } catch (err) {
    console.error('❌ POST /delivery/job-offers error:', err.message);
    res.status(500).json({ error: 'Could not create job offer' });
  }
});

// Get job offers for a contractor
router.get('/delivery/job-offers/contractor/:contractorId', async (req, res) => {
  console.log(`📤 GET /delivery/job-offers/contractor/${req.params.contractorId}`);
  try {
    const { contractorId } = req.params;
    const { data, error } = await supabase
      .from('delivery_job_offers')
      .select('*, job:delivery_jobs(*)')
      .eq('contractor_id', contractorId)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    console.log(`✅ Found ${data.length} job offers`);
    res.json({ offers: data });
  } catch (err) {
    console.error('❌ GET /delivery/job-offers error:', err.message);
    res.status(500).json({ error: 'Could not fetch job offers' });
  }
});

// Accept/reject job offer
router.patch('/delivery/job-offers/:id', async (req, res) => {
  console.log(`📤 PATCH /delivery/job-offers/${req.params.id}`);
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    const updates = {
      status,
      responded_at: new Date().toISOString()
    };
    
    const { data, error } = await supabase
      .from('delivery_job_offers')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    
    // If accepted, update the job
    if (status === 'accepted' && data.job_id && data.contractor_id) {
      await supabase
        .from('delivery_jobs')
        .update({
          status: 'assigned',
          assigned_contractor_id: data.contractor_id
        })
        .eq('id', data.job_id);
    }
    
    console.log('✅ Job offer updated');
    res.json({ offer: data });
  } catch (err) {
    console.error('❌ PATCH /delivery/job-offers error:', err.message);
    res.status(500).json({ error: 'Could not update job offer' });
  }
});

// Add tracking point
router.post('/delivery/tracking', async (req, res) => {
  console.log('📍 POST /delivery/tracking');
  try {
    const tracking = req.body;
    const { data, error } = await supabase
      .from('delivery_tracking')
      .insert(tracking)
      .select()
      .single();
    
    if (error) throw error;
    
    console.log('✅ Tracking point added');
    res.json({ tracking: data });
  } catch (err) {
    console.error('❌ POST /delivery/tracking error:', err.message);
    res.status(500).json({ error: 'Could not add tracking point' });
  }
});

// Get tracking history for a job
router.get('/delivery/tracking/:jobId', async (req, res) => {
  console.log(`📍 GET /delivery/tracking/${req.params.jobId}`);
  try {
    const { jobId } = req.params;
    const { data, error } = await supabase
      .from('delivery_tracking')
      .select('*')
      .eq('job_id', jobId)
      .order('timestamp', { ascending: true });
    
    if (error) throw error;
    
    console.log(`✅ Found ${data.length} tracking points`);
    res.json({ tracking: data });
  } catch (err) {
    console.error('❌ GET /delivery/tracking error:', err.message);
    res.status(500).json({ error: 'Could not fetch tracking history' });
  }
});

// Find nearby contractors for a job
router.post('/delivery/find-contractors', async (req, res) => {
  console.log('🔍 POST /delivery/find-contractors');
  try {
    const { latitude, longitude, max_distance_km = 20 } = req.body;
    
    const { data, error } = await supabase.rpc('find_nearby_contractors', {
      job_lat: latitude,
      job_lon: longitude,
      max_distance_km
    });
    
    if (error) throw error;
    
    console.log(`✅ Found ${data.length} nearby contractors`);
    res.json({ contractors: data });
  } catch (err) {
    console.error('❌ POST /delivery/find-contractors error:', err.message);
    res.status(500).json({ error: 'Could not find contractors' });
  }
});

// ==================== CUSTOMERS ====================

// Get all customers for a store
router.get('/customers', async (req, res) => {
  console.log('📋 GET /customers');
  try {
    const { store_id } = req.query;
    let query = supabase.from('customers').select('*').order('created_at', { ascending: false });
    
    if (store_id) {
      query = query.eq('store_id', store_id);
    }
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    console.log(`✅ Found ${data.length} customers`);
    res.json({ customers: data });
  } catch (err) {
    console.error('❌ GET /customers error:', err.message);
    res.status(500).json({ error: 'Could not fetch customers' });
  }
});

// Create a new customer
router.post('/customers', async (req, res) => {
  console.log('➕ POST /customers');
  try {
    const { store_id, name, email, metadata } = req.body;
    
    if (!store_id || !email) {
      return res.status(400).json({ error: 'store_id and email are required' });
    }
    
    const { data, error } = await supabase
      .from('customers')
      .insert({
        store_id,
        name,
        email,
        metadata: metadata || {}
      })
      .select()
      .single();
    
    if (error) throw error;
    
    console.log('✅ Customer created:', data.id);
    res.json({ customer: data });
  } catch (err) {
    console.error('❌ POST /customers error:', err.message);
    res.status(500).json({ error: 'Could not create customer' });
  }
});

// Update a customer
router.patch('/customers/:id', async (req, res) => {
  console.log(`🔄 PATCH /customers/${req.params.id}`);
  try {
    const { id } = req.params;
    const { name, email, metadata } = req.body;
    
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (email !== undefined) updates.email = email;
    if (metadata !== undefined) updates.metadata = metadata;
    
    const { data, error } = await supabase
      .from('customers')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    
    console.log('✅ Customer updated:', id);
    res.json({ customer: data });
  } catch (err) {
    console.error('❌ PATCH /customers error:', err.message);
    res.status(500).json({ error: 'Could not update customer' });
  }
});

// Get a single customer
router.get('/customers/:id', async (req, res) => {
  console.log(`📋 GET /customers/${req.params.id}`);
  try {
    const { id } = req.params;
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    console.log('✅ Customer found:', id);
    res.json({ customer: data });
  } catch (err) {
    console.error('❌ GET /customers/:id error:', err.message);
    res.status(500).json({ error: 'Could not fetch customer' });
  }
});

module.exports = router;

