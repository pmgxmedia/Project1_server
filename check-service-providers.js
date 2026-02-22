require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function checkServiceProviders() {
  console.log('🔍 Checking service_providers table...\n');
  
  try {
    const { data, error, count } = await supabase
      .from('service_providers')
      .select('*', { count: 'exact' })
      .limit(1);
    
    if (error) {
      console.log(`❌ service_providers table: Does not exist or has error`);
      console.log(`   Error: ${error.message}`);
      console.log(`   Code: ${error.code}`);
      console.log(`   Details: ${error.details}\n`);
      console.log('✨ Solution: Run the migration file:');
      console.log('   supabase/migrations/add_service_delivery_system.sql\n');
    } else {
      console.log(`✅ service_providers table: Exists and accessible`);
      console.log(`   Total records: ${count}`);
      console.log(`   Sample records: ${data?.length || 0}\n`);
      if (data && data.length > 0) {
        console.log('Sample data:', JSON.stringify(data[0], null, 2));
      }
    }
  } catch (err) {
    console.log(`❌ Unexpected error: ${err.message}\n`);
  }
  
  // Also check delivery_requests table
  console.log('\n🔍 Checking delivery_requests table...\n');
  
  try {
    const { data, error, count } = await supabase
      .from('delivery_requests')
      .select('*', { count: 'exact' })
      .limit(1);
    
    if (error) {
      console.log(`❌ delivery_requests table: Does not exist or has error`);
      console.log(`   Error: ${error.message}\n`);
    } else {
      console.log(`✅ delivery_requests table: Exists and accessible`);
      console.log(`   Total records: ${count}\n`);
    }
  } catch (err) {
    console.log(`❌ Unexpected error: ${err.message}\n`);
  }
}

checkServiceProviders();
