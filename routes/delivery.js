const express = require('express');
const router = express.Router();
const supabase = require('../supabaseClient');

// ============================================
// SSE CLIENTS MANAGEMENT
// ============================================
const sseClients = new Map(); // storeId -> Set of response objects

function sendSSEToStore(storeId, eventType, data) {
  const clients = sseClients.get(storeId);
  if (clients && clients.size > 0) {
    const message = `event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
    clients.forEach(client => {
      try {
        client.write(message);
      } catch (err) {
        console.error('Error sending SSE:', err);
      }
    });
  }
}

// ============================================
// SSE ENDPOINT FOR REAL-TIME UPDATES
// ============================================
router.get('/stream/:storeId', (req, res) => {
  const { storeId } = req.params;

  // Set headers for SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');

  // Add client to the store's client list
  if (!sseClients.has(storeId)) {
    sseClients.set(storeId, new Set());
  }
  sseClients.get(storeId).add(res);

  console.log(`📡 SSE client connected for store ${storeId}`);

  // Send initial connection message
  res.write(`event: connected\ndata: ${JSON.stringify({ message: 'Connected to delivery updates' })}\n\n`);

  // Remove client on disconnect
  req.on('close', () => {
    const clients = sseClients.get(storeId);
    if (clients) {
      clients.delete(res);
      if (clients.size === 0) {
        sseClients.delete(storeId);
      }
    }
    console.log(`📡 SSE client disconnected for store ${storeId}`);
  });
});

// ============================================
// CONTRACTORS ROUTES
// ============================================

// Get all contractors for a store
router.get('/contractors/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const { status, type } = req.query;

    let query = supabase
      .from('delivery_contractors')
      .select('*')
      .eq('store_id', storeId);

    if (status) query = query.eq('status', status);
    if (type) query = query.eq('type', type);

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ contractors: data || [] });
  } catch (err) {
    console.error('Error fetching contractors:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get single contractor
router.get('/contractors/:storeId/:contractorId', async (req, res) => {
  try {
    const { storeId, contractorId } = req.params;

    const { data, error } = await supabase
      .from('delivery_contractors')
      .select('*')
      .eq('store_id', storeId)
      .eq('id', contractorId)
      .single();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Contractor not found' });

    res.json({ contractor: data });
  } catch (err) {
    console.error('Error fetching contractor:', err);
    res.status(500).json({ error: err.message });
  }
});

// Create contractor
router.post('/contractors/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const contractorData = {
      store_id: storeId,
      ...req.body
    };

    const { data, error } = await supabase
      .from('delivery_contractors')
      .insert([contractorData])
      .select()
      .single();

    if (error) throw error;

    // Send SSE update
    sendSSEToStore(storeId, 'contractor_created', data);

    res.status(201).json({ contractor: data });
  } catch (err) {
    console.error('Error creating contractor:', err);
    res.status(500).json({ error: err.message });
  }
});

// Update contractor
router.put('/contractors/:storeId/:contractorId', async (req, res) => {
  try {
    const { storeId, contractorId } = req.params;
    const updates = req.body;

    const { data, error } = await supabase
      .from('delivery_contractors')
      .update(updates)
      .eq('store_id', storeId)
      .eq('id', contractorId)
      .select()
      .single();

    if (error) throw error;

    // Send SSE update
    sendSSEToStore(storeId, 'contractor_updated', data);

    res.json({ contractor: data });
  } catch (err) {
    console.error('Error updating contractor:', err);
    res.status(500).json({ error: err.message });
  }
});

// Update contractor location
router.post('/contractors/:storeId/:contractorId/location', async (req, res) => {
  try {
    const { storeId, contractorId } = req.params;
    const { lat, lng } = req.body;

    const { data, error } = await supabase
      .from('delivery_contractors')
      .update({ current_location: { lat, lng } })
      .eq('store_id', storeId)
      .eq('id', contractorId)
      .select()
      .single();

    if (error) throw error;

    // Send SSE update for live tracking
    sendSSEToStore(storeId, 'contractor_location_update', {
      contractorId,
      location: { lat, lng }
    });

    res.json({ contractor: data });
  } catch (err) {
    console.error('Error updating contractor location:', err);
    res.status(500).json({ error: err.message });
  }
});

// Delete contractor
router.delete('/contractors/:storeId/:contractorId', async (req, res) => {
  try {
    const { storeId, contractorId } = req.params;

    const { error } = await supabase
      .from('delivery_contractors')
      .delete()
      .eq('store_id', storeId)
      .eq('id', contractorId);

    if (error) throw error;

    // Send SSE update
    sendSSEToStore(storeId, 'contractor_deleted', { contractorId });

    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting contractor:', err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================
// DELIVERY JOBS ROUTES
// ============================================

// Get all jobs for a store
router.get('/jobs/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const { status, contractorId, limit = 100 } = req.query;

    let query = supabase
      .from('delivery_jobs')
      .select('*')
      .eq('store_id', storeId);

    if (status) query = query.eq('status', status);
    if (contractorId) query = query.eq('contractor_id', contractorId);

    const { data, error } = await query
      .order('created_at', { ascending: false })
      .limit(parseInt(limit));

    if (error) throw error;
    res.json({ jobs: data || [] });
  } catch (err) {
    console.error('Error fetching jobs:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get single job
router.get('/jobs/:storeId/:jobId', async (req, res) => {
  try {
    const { storeId, jobId } = req.params;

    const { data, error } = await supabase
      .from('delivery_jobs')
      .select('*')
      .eq('store_id', storeId)
      .eq('id', jobId)
      .single();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Job not found' });

    res.json({ job: data });
  } catch (err) {
    console.error('Error fetching job:', err);
    res.status(500).json({ error: err.message });
  }
});

// Create delivery job
router.post('/jobs/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const jobData = {
      store_id: storeId,
      ...req.body
    };

    const { data, error } = await supabase
      .from('delivery_jobs')
      .insert([jobData])
      .select()
      .single();

    if (error) throw error;

    // Create tracking event
    await supabase.from('delivery_tracking_events').insert([{
      job_id: data.id,
      event_type: 'job_created',
      status: data.status,
      notes: 'Job created'
    }]);

    // Send SSE update
    sendSSEToStore(storeId, 'job_created', data);

    res.status(201).json({ job: data });
  } catch (err) {
    console.error('Error creating job:', err);
    res.status(500).json({ error: err.message });
  }
});

// Update job
router.put('/jobs/:storeId/:jobId', async (req, res) => {
  try {
    const { storeId, jobId } = req.params;
    const updates = req.body;

    // Set timestamps based on status changes
    const timestampUpdates = {};
    if (updates.status === 'assigned' && !updates.assigned_at) {
      timestampUpdates.assigned_at = new Date().toISOString();
    }
    if (updates.status === 'accepted' && !updates.accepted_at) {
      timestampUpdates.accepted_at = new Date().toISOString();
    }
    if (updates.status === 'picked_up' && !updates.picked_up_at) {
      timestampUpdates.picked_up_at = new Date().toISOString();
    }
    if (updates.status === 'delivered' && !updates.delivered_at) {
      timestampUpdates.delivered_at = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from('delivery_jobs')
      .update({ ...updates, ...timestampUpdates })
      .eq('store_id', storeId)
      .eq('id', jobId)
      .select()
      .single();

    if (error) throw error;

    // Send SSE update
    sendSSEToStore(storeId, 'job_updated', data);

    res.json({ job: data });
  } catch (err) {
    console.error('Error updating job:', err);
    res.status(500).json({ error: err.message });
  }
});

// Assign job to contractor
router.post('/jobs/:storeId/:jobId/assign', async (req, res) => {
  try {
    const { storeId, jobId } = req.params;
    const { contractorId } = req.body;

    const { data, error } = await supabase
      .from('delivery_jobs')
      .update({
        contractor_id: contractorId,
        status: 'assigned',
        assigned_at: new Date().toISOString()
      })
      .eq('store_id', storeId)
      .eq('id', jobId)
      .select()
      .single();

    if (error) throw error;

    // Create tracking event
    await supabase.from('delivery_tracking_events').insert([{
      job_id: jobId,
      contractor_id: contractorId,
      event_type: 'job_assigned',
      status: 'assigned',
      notes: 'Job assigned to contractor'
    }]);

    // Send SSE update
    sendSSEToStore(storeId, 'job_assigned', data);

    res.json({ job: data });
  } catch (err) {
    console.error('Error assigning job:', err);
    res.status(500).json({ error: err.message });
  }
});

// Update job location (for live tracking)
router.post('/jobs/:storeId/:jobId/location', async (req, res) => {
  try {
    const { storeId, jobId } = req.params;
    const { lat, lng, contractorId } = req.body;

    // Create tracking event
    await supabase.from('delivery_tracking_events').insert([{
      job_id: jobId,
      contractor_id: contractorId,
      event_type: 'location_update',
      location: { lat, lng }
    }]);

    // Send SSE update for live tracking
    sendSSEToStore(storeId, 'job_location_update', {
      jobId,
      contractorId,
      location: { lat, lng }
    });

    res.json({ success: true });
  } catch (err) {
    console.error('Error updating job location:', err);
    res.status(500).json({ error: err.message });
  }
});

// Cancel job
router.post('/jobs/:storeId/:jobId/cancel', async (req, res) => {
  try {
    const { storeId, jobId } = req.params;
    const { reason } = req.body;

    const { data, error } = await supabase
      .from('delivery_jobs')
      .update({
        status: 'cancelled',
        notes: reason || 'Job cancelled'
      })
      .eq('store_id', storeId)
      .eq('id', jobId)
      .select()
      .single();

    if (error) throw error;

    // Create tracking event
    await supabase.from('delivery_tracking_events').insert([{
      job_id: jobId,
      event_type: 'cancelled',
      status: 'cancelled',
      notes: reason || 'Job cancelled'
    }]);

    // Send SSE update
    sendSSEToStore(storeId, 'job_cancelled', data);

    res.json({ job: data });
  } catch (err) {
    console.error('Error cancelling job:', err);
    res.status(500).json({ error: err.message });
  }
});

// Delete job
router.delete('/jobs/:storeId/:jobId', async (req, res) => {
  try {
    const { storeId, jobId } = req.params;

    const { error } = await supabase
      .from('delivery_jobs')
      .delete()
      .eq('store_id', storeId)
      .eq('id', jobId);

    if (error) throw error;

    // Send SSE update
    sendSSEToStore(storeId, 'job_deleted', { jobId });

    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting job:', err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================
// TRACKING ROUTES
// ============================================

// Get tracking history for a job
router.get('/tracking/:storeId/:jobId', async (req, res) => {
  try {
    const { storeId, jobId } = req.params;

    // Verify job belongs to store
    const { data: job } = await supabase
      .from('delivery_jobs')
      .select('id')
      .eq('store_id', storeId)
      .eq('id', jobId)
      .single();

    if (!job) return res.status(404).json({ error: 'Job not found' });

    const { data, error } = await supabase
      .from('delivery_tracking_events')
      .select('*')
      .eq('job_id', jobId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ events: data || [] });
  } catch (err) {
    console.error('Error fetching tracking:', err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================
// ANALYTICS ROUTES
// ============================================

// Get real-time analytics
router.get('/analytics/:storeId/realtime', async (req, res) => {
  try {
    const { storeId } = req.params;

    const { data, error } = await supabase
      .from('delivery_analytics_realtime')
      .select('*')
      .eq('store_id', storeId)
      .single();

    if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows

    res.json({ analytics: data || {
      completed_today: 0,
      active_jobs: 0,
      failed_today: 0,
      cancelled_today: 0,
      revenue_today: 0,
      avg_delivery_time_minutes: 0,
      total_distance_today: 0,
      active_contractors: 0
    }});
  } catch (err) {
    console.error('Error fetching analytics:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get historical analytics
router.get('/analytics/:storeId/history', async (req, res) => {
  try {
    const { storeId } = req.params;
    const { days = 7 } = req.query;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const { data, error } = await supabase
      .from('delivery_analytics_snapshots')
      .select('*')
      .eq('store_id', storeId)
      .gte('snapshot_date', startDate.toISOString().split('T')[0])
      .order('snapshot_date', { ascending: false });

    if (error) throw error;
    res.json({ analytics: data || [] });
  } catch (err) {
    console.error('Error fetching historical analytics:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get contractor performance
router.get('/analytics/:storeId/contractors', async (req, res) => {
  try {
    const { storeId } = req.params;

    const { data, error } = await supabase
      .from('contractor_performance')
      .select('*')
      .eq('store_id', storeId)
      .order('completed_jobs', { ascending: false });

    if (error) throw error;
    res.json({ contractors: data || [] });
  } catch (err) {
    console.error('Error fetching contractor performance:', err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================
// RATINGS ROUTES
// ============================================

// Get ratings for a contractor
router.get('/ratings/:storeId/contractor/:contractorId', async (req, res) => {
  try {
    const { storeId, contractorId } = req.params;

    const { data, error } = await supabase
      .from('delivery_contractor_ratings')
      .select('*')
      .eq('store_id', storeId)
      .eq('contractor_id', contractorId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ ratings: data || [] });
  } catch (err) {
    console.error('Error fetching ratings:', err);
    res.status(500).json({ error: err.message });
  }
});

// Create rating
router.post('/ratings/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const ratingData = {
      store_id: storeId,
      ...req.body
    };

    const { data, error } = await supabase
      .from('delivery_contractor_ratings')
      .insert([ratingData])
      .select()
      .single();

    if (error) throw error;

    // Send SSE update
    sendSSEToStore(storeId, 'rating_created', data);

    res.status(201).json({ rating: data });
  } catch (err) {
    console.error('Error creating rating:', err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================
// ZONES ROUTES
// ============================================

// Get delivery zones
router.get('/zones/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;

    const { data, error } = await supabase
      .from('delivery_zones')
      .select('*')
      .eq('store_id', storeId)
      .order('name');

    if (error) throw error;
    res.json({ zones: data || [] });
  } catch (err) {
    console.error('Error fetching zones:', err);
    res.status(500).json({ error: err.message });
  }
});

// Create zone
router.post('/zones/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const zoneData = {
      store_id: storeId,
      ...req.body
    };

    const { data, error } = await supabase
      .from('delivery_zones')
      .insert([zoneData])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ zone: data });
  } catch (err) {
    console.error('Error creating zone:', err);
    res.status(500).json({ error: err.message });
  }
});

// Update zone
router.put('/zones/:storeId/:zoneId', async (req, res) => {
  try {
    const { storeId, zoneId } = req.params;

    const { data, error } = await supabase
      .from('delivery_zones')
      .update(req.body)
      .eq('store_id', storeId)
      .eq('id', zoneId)
      .select()
      .single();

    if (error) throw error;
    res.json({ zone: data });
  } catch (err) {
    console.error('Error updating zone:', err);
    res.status(500).json({ error: err.message });
  }
});

// Delete zone
router.delete('/zones/:storeId/:zoneId', async (req, res) => {
  try {
    const { storeId, zoneId } = req.params;

    const { error } = await supabase
      .from('delivery_zones')
      .delete()
      .eq('store_id', storeId)
      .eq('id', zoneId);

    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting zone:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
