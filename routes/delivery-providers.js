const express = require('express');
const router = express.Router();
const supabase = require('../supabaseClient');
const bcrypt = require('bcrypt');

// ============================================
// DELIVERY PROVIDER AUTH
// ============================================

// Provider Login
router.post('/auth/login', async (req, res) => {
  console.log('🚚 POST /delivery-providers/auth/login');
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }
    
    const { data: providers, error } = await supabase
      .from('delivery_providers')
      .select('*')
      .eq('email', email)
      .single();
    
    if (error || !providers) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const passwordMatch = await bcrypt.compare(password, providers.password);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const { password: _, ...providerData } = providers;
    res.json({ success: true, provider: providerData });
  } catch (err) {
    console.error('❌ Provider login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Provider Registration
router.post('/auth/register', async (req, res) => {
  console.log('🚚 POST /delivery-providers/auth/register');
  try {
    const { name, email, password, phone, business_name, business_address, service_area } = req.body;
    
    if (!name || !email || !password || !business_name) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const { data, error } = await supabase
      .from('delivery_providers')
      .insert({
        name,
        email,
        password: hashedPassword,
        phone,
        business_name,
        business_address,
        service_area
      })
      .select()
      .single();
    
    if (error) {
      if (error.code === '23505') {
        return res.status(409).json({ error: 'Email already registered' });
      }
      throw error;
    }
    
    const { password: _, ...providerData } = data;
    res.json({ success: true, provider: providerData });
  } catch (err) {
    console.error('❌ Provider registration error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// ============================================
// DELIVERY PROVIDERS CRUD
// ============================================

// Get all providers (for store owners to choose from)
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('delivery_providers')
      .select('id, name, business_name, phone, service_area, base_fee, per_km_rate, min_order_value, rating, total_deliveries, status')
      .eq('status', 'active')
      .order('rating', { ascending: false });
    
    if (error) throw error;
    res.json({ providers: data || [] });
  } catch (err) {
    console.error('❌ Fetch providers error:', err);
    res.status(500).json({ error: 'Failed to fetch providers' });
  }
});

// Get provider profile
router.get('/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('delivery_providers')
      .select('id, name, business_name, phone, email, business_address, service_area, base_fee, per_km_rate, min_order_value, rating, total_deliveries, status, created_at')
      .eq('id', req.params.id)
      .single();
    
    if (error) throw error;
    res.json({ provider: data });
  } catch (err) {
    console.error('❌ Fetch provider error:', err);
    res.status(500).json({ error: 'Provider not found' });
  }
});

// ============================================
// DELIVERY REQUESTS - STORE SIDE
// ============================================

// Create delivery request (store requests delivery)
router.post('/requests', async (req, res) => {
  console.log('📦 POST /delivery-providers/requests');
  try {
    const {
      store_id,
      provider_id,
      order_id,
      pickup_address,
      delivery_address,
      customer_name,
      customer_phone,
      package_description,
      package_weight,
      delivery_instructions,
      estimated_fee,
      distance_km,
      priority
    } = req.body;
    
    if (!store_id || !provider_id || !pickup_address || !delivery_address || !customer_name || !customer_phone) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    const { data, error } = await supabase
      .from('delivery_requests')
      .insert({
        store_id,
        provider_id,
        order_id,
        pickup_address,
        delivery_address,
        customer_name,
        customer_phone,
        package_description,
        package_weight,
        delivery_instructions,
        estimated_fee,
        distance_km,
        priority: priority || 'normal',
        status: 'pending'
      })
      .select()
      .single();
    
    if (error) throw error;
    
    // Create history entry
    await supabase.from('delivery_request_history').insert({
      request_id: data.id,
      status: 'pending',
      notes: 'Delivery request created',
      created_by: 'store'
    });
    
    console.log('✅ Delivery request created:', data.request_number);
    res.json({ success: true, request: data });
  } catch (err) {
    console.error('❌ Create request error:', err);
    res.status(500).json({ error: 'Failed to create request' });
  }
});

// Get requests for a store
router.get('/requests/store/:storeId', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('delivery_requests')
      .select(`
        *,
        delivery_providers (
          id, name, business_name, phone, rating
        )
      `)
      .eq('store_id', req.params.storeId)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    res.json({ requests: data || [] });
  } catch (err) {
    console.error('❌ Fetch store requests error:', err);
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
});

// ============================================
// DELIVERY REQUESTS - PROVIDER SIDE
// ============================================

// Get requests for a provider
router.get('/requests/provider/:providerId', async (req, res) => {
  try {
    const { status } = req.query;
    
    let query = supabase
      .from('delivery_requests')
      .select(`
        *,
        stores (
          id, name, email, phone, slug
        )
      `)
      .eq('provider_id', req.params.providerId);
    
    if (status) {
      query = query.eq('status', status);
    }
    
    query = query.order('created_at', { ascending: false });
    
    const { data, error } = await query;
    
    if (error) throw error;
    res.json({ requests: data || [] });
  } catch (err) {
    console.error('❌ Fetch provider requests error:', err);
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
});

// Accept delivery request
router.post('/requests/:id/accept', async (req, res) => {
  console.log(`✅ POST /delivery-providers/requests/${req.params.id}/accept`);
  try {
    const { provider_notes, final_fee } = req.body;
    
    const { data, error } = await supabase
      .from('delivery_requests')
      .update({
        status: 'accepted',
        accepted_at: new Date().toISOString(),
        provider_notes,
        final_fee: final_fee || null
      })
      .eq('id', req.params.id)
      .select()
      .single();
    
    if (error) throw error;
    
    // Log to history
    await supabase.from('delivery_request_history').insert({
      request_id: req.params.id,
      status: 'accepted',
      notes: provider_notes || 'Request accepted',
      created_by: 'provider'
    });
    
    res.json({ success: true, request: data });
  } catch (err) {
    console.error('❌ Accept request error:', err);
    res.status(500).json({ error: 'Failed to accept request' });
  }
});

// Reject delivery request
router.post('/requests/:id/reject', async (req, res) => {
  console.log(`❌ POST /delivery-providers/requests/${req.params.id}/reject`);
  try {
    const { rejection_reason } = req.body;
    
    if (!rejection_reason) {
      return res.status(400).json({ error: 'Rejection reason required' });
    }
    
    const { data, error } = await supabase
      .from('delivery_requests')
      .update({
        status: 'rejected',
        rejected_at: new Date().toISOString(),
        rejection_reason
      })
      .eq('id', req.params.id)
      .select()
      .single();
    
    if (error) throw error;
    
    // Log to history
    await supabase.from('delivery_request_history').insert({
      request_id: req.params.id,
      status: 'rejected',
      notes: rejection_reason,
      created_by: 'provider'
    });
    
    res.json({ success: true, request: data });
  } catch (err) {
    console.error('❌ Reject request error:', err);
    res.status(500).json({ error: 'Failed to reject request' });
  }
});

// Update delivery status
router.post('/requests/:id/status', async (req, res) => {
  console.log(`🔄 POST /delivery-providers/requests/${req.params.id}/status`);
  try {
    const { status, notes, location } = req.body;
    
    const validStatuses = ['picked_up', 'in_transit', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    
    const updates = {
      status,
      provider_notes: notes
    };
    
    // Set timestamp based on status
    if (status === 'picked_up') updates.picked_up_at = new Date().toISOString();
    if (status === 'delivered') updates.delivered_at = new Date().toISOString();
    if (status === 'cancelled') updates.cancelled_at = new Date().toISOString();
    
    // Update location if provided
    if (location) {
      updates.current_location = location;
    }
    
    const { data, error } = await supabase
      .from('delivery_requests')
      .update(updates)
      .eq('id', req.params.id)
      .select()
      .single();
    
    if (error) throw error;
    
    // Log to history
    await supabase.from('delivery_request_history').insert({
      request_id: req.params.id,
      status,
      notes: notes || `Status updated to ${status}`,
      location,
      created_by: 'provider'
    });
    
    // Update provider stats if delivered
    if (status === 'delivered') {
      await supabase.rpc('increment', {
        table_name: 'delivery_providers',
        row_id: data.provider_id,
        column_name: 'total_deliveries'
      });
    }
    
    res.json({ success: true, request: data });
  } catch (err) {
    console.error('❌ Update status error:', err);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

// Get delivery history
router.get('/requests/:id/history', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('delivery_request_history')
      .select('*')
      .eq('request_id', req.params.id)
      .order('created_at', { ascending: true });
    
    if (error) throw error;
    res.json({ history: data || [] });
  } catch (err) {
    console.error('❌ Fetch history error:', err);
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

module.exports = router;
