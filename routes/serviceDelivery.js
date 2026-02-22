const express = require('express');
const router = express.Router();
const supabase = require('../supabaseClient');
const bcrypt = require('bcrypt');

// ============================================
// SERVICE PROVIDER AUTH & MANAGEMENT
// ============================================

// Service Provider Login
router.post('/providers/login', async (req, res) => {
  console.log('🔐 POST /service-delivery/providers/login');
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    
    console.log('Attempting login for:', email);
    
    const { data: providers, error } = await supabase
      .from('service_providers')
      .select('*')
      .eq('email', email)
      .single();
    
    if (error) {
      console.error('Database query error:', error);
      
      if (error.code === '42P01') {
        return res.status(500).json({ 
          error: 'Database table not found. Please run the migration first.',
          details: 'Run: node setup-service-delivery.js for instructions'
        });
      }
      
      if (error.code === 'PGRST116') {
        // No rows returned
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      
      throw error;
    }
    
    if (!providers) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    console.log('Provider found, verifying password...');
    const passwordMatch = await bcrypt.compare(password, providers.password);
    
    if (!passwordMatch) {
      console.log('Password mismatch');
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    console.log('✅ Login successful for:', email);
    
    const { password: _, ...providerData } = providers;
    
    res.json({ 
      success: true, 
      provider: providerData,
      message: 'Login successful' 
    });
  } catch (err) {
    console.error('❌ Provider login error:', err);
    res.status(500).json({ 
      error: 'Login failed',
      details: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
});

// Register Service Provider
router.post('/providers/register', async (req, res) => {
  console.log('📝 POST /service-delivery/providers/register');
  console.log('Request body:', { ...req.body, password: '[REDACTED]' });
  
  try {
    const { name, email, phone, password, company_name, vehicle_type, service_area } = req.body;
    
    // Validate required fields
    if (!name || !email || !phone || !password) {
      return res.status(400).json({ error: 'Name, email, phone, and password are required' });
    }
    
    // Validate email format
    const emailRegex = /.+@.+\..+/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }
    
    // Validate password length
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    
    console.log('Hashing password...');
    const hashedPassword = await bcrypt.hash(password, 10);
    
    console.log('Inserting into database...');
    
    // Build insert object
    // Note: If approval_status column exists in your DB, you can manually add it here
    const insertData = {
      name,
      email,
      phone,
      password: hashedPassword,
      company_name,
      vehicle_type,
      service_area: service_area || [],
      status: 'active' // Active by default - change to 'inactive' if using approval workflow
    };
    
    // Insert into database
    const { data, error } = await supabase
      .from('service_providers')
      .insert(insertData)
      .select()
      .single();
    
    if (error) {
      console.error('Database error:', error);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      console.error('Error details:', JSON.stringify(error, null, 2));
      
      // Handle specific database errors
      if (error.code === '23505') {
        return res.status(400).json({ error: 'Email already registered' });
      }
      
      if (error.code === '42P01') {
        return res.status(500).json({ 
          error: 'Database table not found. Please run the migration first.',
          details: 'Run: node setup-service-delivery.js for instructions'
        });
      }
      
      // Return more detailed error for debugging
      return res.status(500).json({ 
        error: 'Database operation failed',
        details: error.message,
        code: error.code
      });
    }
    
    console.log('✅ Provider registered successfully:', data?.id || 'mock-id');
    
    const { password: _, ...providerData } = data;
    
    res.json({ success: true, provider: providerData });
  } catch (err) {
    console.error('❌ Provider registration error:', err);
    console.error('Stack trace:', err.stack);
    res.status(500).json({ 
      error: 'Registration failed',
      details: err.message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }
});

// Get All Service Providers (for store owners to select)
router.get('/providers', async (req, res) => {
  console.log('📦 GET /service-delivery/providers');
  try {
    const { data, error } = await supabase
      .from('service_providers')
      .select('id, name, email, phone, company_name, vehicle_type, service_area, rating, total_deliveries, status')
      .eq('status', 'active')
      .order('rating', { ascending: false });
    
    if (error) throw error;
    
    res.json({ providers: data || [] });
  } catch (err) {
    console.error('❌ Error fetching providers:', err);
    res.status(500).json({ error: 'Failed to fetch providers' });
  }
});

// Get Provider Profile
router.get('/providers/:providerId', async (req, res) => {
  console.log(`📦 GET /service-delivery/providers/${req.params.providerId}`);
  try {
    const { providerId } = req.params;
    
    const { data, error } = await supabase
      .from('service_providers')
      .select('id, name, email, phone, company_name, vehicle_type, service_area, rating, total_deliveries, status, created_at')
      .eq('id', providerId)
      .single();
    
    if (error) throw error;
    
    res.json({ provider: data });
  } catch (err) {
    console.error('❌ Error fetching provider:', err);
    res.status(500).json({ error: 'Failed to fetch provider' });
  }
});

// ============================================
// DELIVERY REQUESTS MANAGEMENT
// ============================================

// Create Delivery Request (Store Owner)
router.post('/requests', async (req, res) => {
  console.log('📦 POST /service-delivery/requests');
  try {
    const {
      store_id,
      provider_id,
      customer_name,
      customer_phone,
      pickup_address,
      delivery_address,
      delivery_notes,
      package_description,
      package_weight,
      package_value,
      estimated_cost,
      priority
    } = req.body;
    
    if (!store_id || !customer_name || !customer_phone || !pickup_address || !delivery_address) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    const { data, error } = await supabase
      .from('delivery_requests')
      .insert({
        store_id,
        provider_id: provider_id || null,
        customer_name,
        customer_phone,
        pickup_address,
        delivery_address,
        delivery_notes,
        package_description,
        package_weight,
        package_value,
        estimated_cost,
        priority: priority || 'normal',
        status: 'pending'
      })
      .select()
      .single();
    
    if (error) throw error;
    
    console.log('✅ Delivery request created:', data.request_number);
    res.json({ success: true, request: data });
  } catch (err) {
    console.error('❌ Error creating delivery request:', err);
    res.status(500).json({ error: 'Failed to create delivery request' });
  }
});

// Get Delivery Requests for Store
router.get('/requests/store/:storeId', async (req, res) => {
  console.log(`📦 GET /service-delivery/requests/store/${req.params.storeId}`);
  try {
    const { storeId } = req.params;
    const { status } = req.query;
    
    let query = supabase
      .from('delivery_requests')
      .select(`
        *,
        service_providers (
          id, name, company_name, phone, vehicle_type, rating
        )
      `)
      .eq('store_id', storeId)
      .order('created_at', { ascending: false });
    
    if (status) {
      query = query.eq('status', status);
    }
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    res.json({ requests: data || [] });
  } catch (err) {
    console.error('❌ Error fetching store requests:', err);
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
});

// Get Delivery Requests for Provider
router.get('/requests/provider/:providerId', async (req, res) => {
  console.log(`📦 GET /service-delivery/requests/provider/${req.params.providerId}`);
  try {
    const { providerId } = req.params;
    const { status } = req.query;
    
    let query = supabase
      .from('delivery_requests')
      .select(`
        *,
        stores (
          id, name, email, phone
        )
      `)
      .eq('provider_id', providerId)
      .order('created_at', { ascending: false });
    
    if (status) {
      query = query.eq('status', status);
    }
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    res.json({ requests: data || [] });
  } catch (err) {
    console.error('❌ Error fetching provider requests:', err);
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
});

// Get Single Delivery Request
router.get('/requests/:requestId', async (req, res) => {
  console.log(`📦 GET /service-delivery/requests/${req.params.requestId}`);
  try {
    const { requestId } = req.params;
    
    const { data, error } = await supabase
      .from('delivery_requests')
      .select(`
        *,
        stores (
          id, name, email, phone
        ),
        service_providers (
          id, name, company_name, phone, vehicle_type, rating
        )
      `)
      .eq('id', requestId)
      .single();
    
    if (error) throw error;
    
    res.json({ request: data });
  } catch (err) {
    console.error('❌ Error fetching request:', err);
    res.status(500).json({ error: 'Failed to fetch request' });
  }
});

// Accept Delivery Request (Provider)
router.post('/requests/:requestId/accept', async (req, res) => {
  console.log(`✅ POST /service-delivery/requests/${req.params.requestId}/accept`);
  try {
    const { requestId } = req.params;
    const { provider_notes } = req.body;
    
    const { data, error } = await supabase
      .from('delivery_requests')
      .update({
        status: 'accepted',
        accepted_at: new Date().toISOString(),
        provider_notes
      })
      .eq('id', requestId)
      .select()
      .single();
    
    if (error) throw error;
    
    console.log('✅ Request accepted:', data.request_number);
    res.json({ success: true, request: data });
  } catch (err) {
    console.error('❌ Error accepting request:', err);
    res.status(500).json({ error: 'Failed to accept request' });
  }
});

// Reject Delivery Request (Provider)
router.post('/requests/:requestId/reject', async (req, res) => {
  console.log(`❌ POST /service-delivery/requests/${req.params.requestId}/reject`);
  try {
    const { requestId } = req.params;
    const { rejection_reason } = req.body;
    
    if (!rejection_reason) {
      return res.status(400).json({ error: 'Rejection reason is required' });
    }
    
    const { data, error } = await supabase
      .from('delivery_requests')
      .update({
        status: 'rejected',
        rejected_at: new Date().toISOString(),
        rejection_reason
      })
      .eq('id', requestId)
      .select()
      .single();
    
    if (error) throw error;
    
    console.log('❌ Request rejected:', data.request_number);
    res.json({ success: true, request: data });
  } catch (err) {
    console.error('❌ Error rejecting request:', err);
    res.status(500).json({ error: 'Failed to reject request' });
  }
});

// Update Delivery Status (Provider)
router.put('/requests/:requestId/status', async (req, res) => {
  console.log(`🔄 PUT /service-delivery/requests/${req.params.requestId}/status`);
  try {
    const { requestId } = req.params;
    const { status, provider_notes, location, final_cost } = req.body;
    
    const validStatuses = ['pending', 'accepted', 'rejected', 'in_transit', 'delivered', 'cancelled', 'failed'];
    
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    
    const updates = {
      status,
      provider_notes
    };
    
    // Set timestamps based on status
    if (status === 'in_transit' && !updates.picked_up_at) {
      updates.picked_up_at = new Date().toISOString();
    }
    if (status === 'delivered') {
      updates.delivered_at = new Date().toISOString();
      if (final_cost) updates.final_cost = final_cost;
    }
    
    const { data, error } = await supabase
      .from('delivery_requests')
      .update(updates)
      .eq('id', requestId)
      .select()
      .single();
    
    if (error) throw error;
    
    // Log status change to history
    if (location || provider_notes) {
      await supabase
        .from('delivery_status_history')
        .insert({
          request_id: requestId,
          status,
          notes: provider_notes,
          location,
          updated_by: 'provider'
        });
    }
    
    console.log('✅ Status updated:', data.request_number, '→', status);
    res.json({ success: true, request: data });
  } catch (err) {
    console.error('❌ Error updating status:', err);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

// Get Delivery Status History
router.get('/requests/:requestId/history', async (req, res) => {
  console.log(`📜 GET /service-delivery/requests/${req.params.requestId}/history`);
  try {
    const { requestId } = req.params;
    
    const { data, error } = await supabase
      .from('delivery_status_history')
      .select('*')
      .eq('request_id', requestId)
      .order('created_at', { ascending: true });
    
    if (error) throw error;
    
    res.json({ history: data || [] });
  } catch (err) {
    console.error('❌ Error fetching history:', err);
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// Cancel Delivery Request (Store Owner)
router.post('/requests/:requestId/cancel', async (req, res) => {
  console.log(`🚫 POST /service-delivery/requests/${req.params.requestId}/cancel`);
  try {
    const { requestId } = req.params;
    
    const { data, error } = await supabase
      .from('delivery_requests')
      .update({
        status: 'cancelled'
      })
      .eq('id', requestId)
      .select()
      .single();
    
    if (error) throw error;
    
    console.log('🚫 Request cancelled:', data.request_number);
    res.json({ success: true, request: data });
  } catch (err) {
    console.error('❌ Error cancelling request:', err);
    res.status(500).json({ error: 'Failed to cancel request' });
  }
});

// ============================================
// RATINGS & REVIEWS
// ============================================

// Submit Provider Rating (Store Owner)
router.post('/ratings', async (req, res) => {
  console.log('⭐ POST /service-delivery/ratings');
  try {
    const { provider_id, store_id, request_id, rating, comment } = req.body;
    
    if (!provider_id || !store_id || !rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Invalid rating data' });
    }
    
    const { data, error } = await supabase
      .from('provider_ratings')
      .insert({
        provider_id,
        store_id,
        request_id,
        rating,
        comment
      })
      .select()
      .single();
    
    if (error) {
      if (error.code === '23505') {
        return res.status(400).json({ error: 'Rating already submitted for this delivery' });
      }
      throw error;
    }
    
    console.log('⭐ Rating submitted');
    res.json({ success: true, rating: data });
  } catch (err) {
    console.error('❌ Error submitting rating:', err);
    res.status(500).json({ error: 'Failed to submit rating' });
  }
});

// Get Provider Ratings
router.get('/providers/:providerId/ratings', async (req, res) => {
  console.log(`⭐ GET /service-delivery/providers/${req.params.providerId}/ratings`);
  try {
    const { providerId } = req.params;
    
    const { data, error } = await supabase
      .from('provider_ratings')
      .select(`
        *,
        stores (
          name
        )
      `)
      .eq('provider_id', providerId)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    res.json({ ratings: data || [] });
  } catch (err) {
    console.error('❌ Error fetching ratings:', err);
    res.status(500).json({ error: 'Failed to fetch ratings' });
  }
});

// ============================================
// ADMIN - PROVIDER APPROVAL MANAGEMENT
// ============================================

// Get Pending Provider Registrations (Admin)
router.get('/admin/providers/pending', async (req, res) => {
  console.log('🔍 GET /service-delivery/admin/providers/pending');
  try {
    // Try with approval_status column first
    let { data, error } = await supabase
      .from('service_providers')
      .select('id, name, email, phone, company_name, vehicle_type, service_area, approval_status, created_at')
      .eq('approval_status', 'pending')
      .order('created_at', { ascending: false });
    
    // If column doesn't exist, return empty array (no pending approvals in old schema)
    if (error && error.code === '42703') {
      console.log('⚠️  approval_status column not found, returning empty list');
      return res.json({ providers: [] });
    }
    
    if (error) throw error;
    
    console.log(`✅ Found ${data?.length || 0} pending provider registrations`);
    res.json({ providers: data || [] });
  } catch (err) {
    console.error('❌ Error fetching pending providers:', err);
    res.status(500).json({ error: 'Failed to fetch pending providers' });
  }
});

// Get All Providers with Approval Status (Admin)
router.get('/admin/providers/all', async (req, res) => {
  console.log('🔍 GET /service-delivery/admin/providers/all');
  try {
    // Try with approval_status column first
    let { data, error } = await supabase
      .from('service_providers')
      .select('id, name, email, phone, company_name, vehicle_type, service_area, rating, total_deliveries, status, approval_status, created_at')
      .order('created_at', { ascending: false });
    
    // If column doesn't exist, fetch without it and add default status
    if (error && error.code === '42703') {
      console.log('⚠️  approval_status column not found, fetching without it...');
      const result = await supabase
        .from('service_providers')
        .select('id, name, email, phone, company_name, vehicle_type, service_area, rating, total_deliveries, status, created_at')
        .order('created_at', { ascending: false });
      
      if (result.error) throw result.error;
      
      // Add default approval_status for compatibility
      data = (result.data || []).map(p => ({
        ...p,
        approval_status: p.status === 'active' ? 'approved' : 'pending'
      }));
      error = null;
    }
    
    if (error) throw error;
    
    res.json({ providers: data || [] });
  } catch (err) {
    console.error('❌ Error fetching all providers:', err);
    res.status(500).json({ error: 'Failed to fetch providers' });
  }
});

// Approve Provider Registration (Admin)
router.post('/admin/providers/:providerId/approve', async (req, res) => {
  console.log(`✅ POST /service-delivery/admin/providers/${req.params.providerId}/approve`);
  try {
    const { providerId } = req.params;
    
    // Try with approval_status first
    let { data, error } = await supabase
      .from('service_providers')
      .update({
        approval_status: 'approved',
        status: 'active',
        updated_at: new Date().toISOString()
      })
      .eq('id', providerId)
      .select()
      .single();
    
    // If column doesn't exist, update without it
    if (error && error.code === '42703') {
      console.log('⚠️  approval_status column not found, updating status only...');
      const result = await supabase
        .from('service_providers')
        .update({
          status: 'active',
          updated_at: new Date().toISOString()
        })
        .eq('id', providerId)
        .select()
        .single();
      data = result.data;
      error = result.error;
    }
    
    if (error) throw error;
    
    console.log(`✅ Provider approved: ${data.name}`);
    res.json({ success: true, provider: data });
  } catch (err) {
    console.error('❌ Error approving provider:', err);
    res.status(500).json({ error: 'Failed to approve provider' });
  }
});

// Reject Provider Registration (Admin)
router.post('/admin/providers/:providerId/reject', async (req, res) => {
  console.log(`❌ POST /service-delivery/admin/providers/${req.params.providerId}/reject`);
  try {
    const { providerId } = req.params;
    const { reason } = req.body;
    
    // Try with approval_status first
    let { data, error } = await supabase
      .from('service_providers')
      .update({
        approval_status: 'rejected',
        status: 'inactive',
        updated_at: new Date().toISOString()
      })
      .eq('id', providerId)
      .select()
      .single();
    
    // If column doesn't exist, update without it
    if (error && error.code === '42703') {
      console.log('⚠️  approval_status column not found, updating status only...');
      const result = await supabase
        .from('service_providers')
        .update({
          status: 'inactive',
          updated_at: new Date().toISOString()
        })
        .eq('id', providerId)
        .select()
        .single();
      data = result.data;
      error = result.error;
    }
    
    if (error) throw error;
    
    console.log(`❌ Provider rejected: ${data.name}`);
    res.json({ success: true, provider: data, rejection_reason: reason });
  } catch (err) {
    console.error('❌ Error rejecting provider:', err);
    res.status(500).json({ error: 'Failed to reject provider' });
  }
});

// Suspend Provider (Admin)
router.post('/admin/providers/:providerId/suspend', async (req, res) => {
  console.log(`⏸️ POST /service-delivery/admin/providers/${req.params.providerId}/suspend`);
  try {
    const { providerId } = req.params;
    
    // Try with approval_status first
    let { data, error } = await supabase
      .from('service_providers')
      .update({
        approval_status: 'suspended',
        status: 'inactive',
        updated_at: new Date().toISOString()
      })
      .eq('id', providerId)
      .select()
      .single();
    
    // If column doesn't exist, update without it
    if (error && error.code === '42703') {
      console.log('⚠️  approval_status column not found, updating status only...');
      const result = await supabase
        .from('service_providers')
        .update({
          status: 'suspended',
          updated_at: new Date().toISOString()
        })
        .eq('id', providerId)
        .select()
        .single();
      data = result.data;
      error = result.error;
    }
    
    if (error) throw error;
    
    console.log(`⏸️ Provider suspended: ${data.name}`);
    res.json({ success: true, provider: data });
  } catch (err) {
    console.error('❌ Error suspending provider:', err);
    res.status(500).json({ error: 'Failed to suspend provider' });
  }
});

// Delete Provider (Admin)
router.delete('/admin/providers/:providerId', async (req, res) => {
  console.log(`🗑️ DELETE /service-delivery/admin/providers/${req.params.providerId}`);
  try {
    const { providerId } = req.params;
    
    const { data, error } = await supabase
      .from('service_providers')
      .delete()
      .eq('id', providerId)
      .select()
      .single();
    
    if (error) throw error;
    
    console.log(`🗑️ Provider deleted: ${data.name}`);
    res.json({ success: true, provider: data });
  } catch (err) {
    console.error('❌ Error deleting provider:', err);
    res.status(500).json({ error: 'Failed to delete provider' });
  }
});

// Create Provider (Admin - for manual addition)
router.post('/admin/providers', async (req, res) => {
  console.log('➕ POST /service-delivery/admin/providers');
  try {
    const { name, email, phone, vehicle_type } = req.body;
    
    if (!name || !email || !phone) {
      return res.status(400).json({ error: 'Name, email, and phone are required' });
    }
    
    // Generate a random password for admin-created accounts
    const tempPassword = Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-8);
    const hashedPassword = await bcrypt.hash(tempPassword, 10);
    
    // Try with approval_status first
    let { data, error } = await supabase
      .from('service_providers')
      .insert({
        name,
        email,
        phone,
        password: hashedPassword,
        vehicle_type: vehicle_type || 'motorcycle',
        service_area: [],
        approval_status: 'approved', // Auto-approve admin-created providers
        status: 'active'
      })
      .select()
      .single();
    
    // If column doesn't exist, insert without it
    if (error && error.code === '42703') {
      console.log('⚠️  approval_status column not found, inserting without it...');
      const result = await supabase
        .from('service_providers')
        .insert({
          name,
          email,
          phone,
          password: hashedPassword,
          vehicle_type: vehicle_type || 'motorcycle',
          service_area: [],
          status: 'active'
        })
        .select()
        .single();
      data = result.data;
      error = result.error;
    }
    
    if (error) {
      if (error.code === '23505') {
        return res.status(400).json({ error: 'Email already registered' });
      }
      throw error;
    }
    
    console.log(`➕ Provider created by admin: ${data.name}`);
    const { password: _, ...providerData } = data;
    res.json({ success: true, provider: providerData, tempPassword });
  } catch (err) {
    console.error('❌ Error creating provider:', err);
    res.status(500).json({ error: 'Failed to create provider' });
  }
});

module.exports = router;
