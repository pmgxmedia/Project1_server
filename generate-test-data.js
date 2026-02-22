// Test Data Generator for Delivery Hub
// Run: node server/generate-test-data.js <storeId>

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

const storeId = process.argv[2];
if (!storeId) {
  console.error('❌ Usage: node generate-test-data.js <storeId>');
  process.exit(1);
}

async function generateTestData() {
  console.log(`🚀 Generating test data for store: ${storeId}\n`);

  try {
    // Create contractors
    console.log('👥 Creating contractors...');
    const contractors = [
      {
        store_id: storeId,
        name: 'Lisa Courier',
        type: 'motorcycle',
        phone: '+27 82 345 6789',
        email: 'lisa@example.com',
        rating: 4.8,
        total_jobs: 250,
        completed_jobs: 247,
        active_jobs: 0,
        status: 'available',
        vehicle_info: { plate: 'CA 123-456', model: 'Honda CBR', color: 'Red' }
      },
      {
        store_id: storeId,
        name: 'John Rider',
        type: 'bike',
        phone: '+27 81 234 5678',
        email: 'john@example.com',
        rating: 4.9,
        total_jobs: 315,
        completed_jobs: 312,
        active_jobs: 0,
        status: 'available',
        vehicle_info: { plate: 'N/A', model: 'Mountain Bike', color: 'Blue' }
      },
      {
        store_id: storeId,
        name: 'Mike Driver',
        type: 'car',
        phone: '+27 83 456 7890',
        email: 'mike@example.com',
        rating: 4.7,
        total_jobs: 192,
        completed_jobs: 189,
        active_jobs: 0,
        status: 'available',
        vehicle_info: { plate: 'CA 789-012', model: 'Toyota Corolla', color: 'Silver' }
      },
      {
        store_id: storeId,
        name: 'Sarah Transport',
        type: 'van',
        phone: '+27 84 567 8901',
        email: 'sarah@example.com',
        rating: 4.6,
        total_jobs: 156,
        completed_jobs: 156,
        active_jobs: 0,
        status: 'offline',
        vehicle_info: { plate: 'CA 345-678', model: 'Ford Transit', color: 'White' }
      }
    ];

    const { data: createdContractors, error: contractorsError } = await supabase
      .from('delivery_contractors')
      .insert(contractors)
      .select();

    if (contractorsError) throw contractorsError;
    console.log(`✅ Created ${createdContractors.length} contractors\n`);

    // Create pending jobs
    console.log('📦 Creating delivery jobs...');
    const jobs = [
      {
        store_id: storeId,
        customer_name: 'David Brown',
        customer_phone: '+27 81 234 5678',
        customer_email: 'david@example.com',
        pickup_address: '789 Long St, Cape Town',
        delivery_address: '321 Beach Rd, Camps Bay',
        status: 'pending',
        priority: 'normal',
        distance_km: 8.7,
        estimated_time_minutes: 35,
        delivery_fee: 65.00,
        payment_status: 'pending',
        notes: 'Please call on arrival'
      },
      {
        store_id: storeId,
        customer_name: 'Rachel Green',
        customer_phone: '+27 82 345 6789',
        customer_email: 'rachel@example.com',
        pickup_address: '456 Main Rd, Observatory',
        delivery_address: '123 High St, Rondebosch',
        status: 'pending',
        priority: 'high',
        distance_km: 4.2,
        estimated_time_minutes: 20,
        delivery_fee: 45.00,
        payment_status: 'pending',
        notes: 'Fragile items - handle with care'
      },
      {
        store_id: storeId,
        customer_name: 'Peter Parker',
        customer_phone: '+27 83 456 7890',
        customer_email: 'peter@example.com',
        pickup_address: '111 Station St, Cape Town',
        delivery_address: '222 Garden Rd, Newlands',
        status: 'pending',
        priority: 'urgent',
        distance_km: 6.5,
        estimated_time_minutes: 28,
        delivery_fee: 75.00,
        payment_status: 'pending',
        notes: 'Urgent delivery - customer waiting'
      }
    ];

    const { data: createdJobs, error: jobsError } = await supabase
      .from('delivery_jobs')
      .insert(jobs)
      .select();

    if (jobsError) throw jobsError;
    console.log(`✅ Created ${createdJobs.length} pending jobs\n`);

    // Create some completed jobs from today
    console.log('✅ Creating completed jobs...');
    const now = new Date();
    const completedJobs = [
      {
        store_id: storeId,
        customer_name: 'Emily Wilson',
        customer_phone: '+27 83 456 7890',
        customer_email: 'emily@example.com',
        pickup_address: '555 Main Rd, Observatory',
        delivery_address: '222 High St, Rondebosch',
        status: 'delivered',
        priority: 'normal',
        distance_km: 3.5,
        estimated_time_minutes: 18,
        delivery_fee: 38.00,
        payment_status: 'paid',
        created_at: new Date(now - 4 * 60 * 60 * 1000).toISOString(),
        delivered_at: new Date(now - 3.5 * 60 * 60 * 1000).toISOString()
      },
      {
        store_id: storeId,
        customer_name: 'James Bond',
        customer_phone: '+27 82 007 0077',
        customer_email: 'james@example.com',
        pickup_address: '007 Secret Rd, Cape Town',
        delivery_address: '008 Covert Ave, Claremont',
        status: 'delivered',
        priority: 'urgent',
        distance_km: 7.2,
        estimated_time_minutes: 30,
        delivery_fee: 80.00,
        payment_status: 'paid',
        created_at: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
        delivered_at: new Date(now - 2.4 * 60 * 60 * 1000).toISOString()
      },
      {
        store_id: storeId,
        customer_name: 'Tony Stark',
        customer_phone: '+27 83 100 1000',
        customer_email: 'tony@example.com',
        pickup_address: '1 Stark Tower, Waterfront',
        delivery_address: '2 Pepper Lane, Green Point',
        status: 'delivered',
        priority: 'high',
        distance_km: 4.8,
        estimated_time_minutes: 22,
        delivery_fee: 55.00,
        payment_status: 'paid',
        created_at: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
        delivered_at: new Date(now - 1.6 * 60 * 60 * 1000).toISOString()
      }
    ];

    const { data: createdCompletedJobs, error: completedError } = await supabase
      .from('delivery_jobs')
      .insert(completedJobs)
      .select();

    if (completedError) throw completedError;
    console.log(`✅ Created ${createdCompletedJobs.length} completed jobs\n`);

    // Create delivery zones
    console.log('🗺️  Creating delivery zones...');
    const zones = [
      {
        store_id: storeId,
        name: 'City Bowl',
        polygon: [
          { lat: -33.925, lng: 18.424 },
          { lat: -33.925, lng: 18.434 },
          { lat: -33.935, lng: 18.434 },
          { lat: -33.935, lng: 18.424 }
        ],
        base_fee: 30.00,
        per_km_fee: 5.00,
        min_order_amount: 100.00,
        max_delivery_time_minutes: 30,
        is_active: true
      },
      {
        store_id: storeId,
        name: 'Atlantic Seaboard',
        polygon: [
          { lat: -33.935, lng: 18.375 },
          { lat: -33.935, lng: 18.405 },
          { lat: -33.955, lng: 18.405 },
          { lat: -33.955, lng: 18.375 }
        ],
        base_fee: 40.00,
        per_km_fee: 6.00,
        min_order_amount: 150.00,
        max_delivery_time_minutes: 45,
        is_active: true
      },
      {
        store_id: storeId,
        name: 'Southern Suburbs',
        polygon: [
          { lat: -33.955, lng: 18.455 },
          { lat: -33.955, lng: 18.485 },
          { lat: -33.985, lng: 18.485 },
          { lat: -33.985, lng: 18.455 }
        ],
        base_fee: 35.00,
        per_km_fee: 5.50,
        min_order_amount: 120.00,
        max_delivery_time_minutes: 40,
        is_active: true
      }
    ];

    const { data: createdZones, error: zonesError } = await supabase
      .from('delivery_zones')
      .insert(zones)
      .select();

    if (zonesError) throw zonesError;
    console.log(`✅ Created ${createdZones.length} delivery zones\n`);

    console.log('🎉 Test data generation complete!\n');
    console.log('Summary:');
    console.log(`  - ${createdContractors.length} contractors`);
    console.log(`  - ${createdJobs.length} pending jobs`);
    console.log(`  - ${createdCompletedJobs.length} completed jobs`);
    console.log(`  - ${createdZones.length} delivery zones`);
    console.log('\n✨ You can now use the Delivery Hub with realistic data!');

  } catch (error) {
    console.error('❌ Error generating test data:', error.message);
    console.error(error);
    process.exit(1);
  }
}

generateTestData();
