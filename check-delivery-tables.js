require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function checkDeliveryTables() {
  console.log('🔍 Checking delivery tables...\n');
  
  const tables = ['contractors', 'delivery_jobs', 'delivery_job_offers', 'delivery_tracking'];
  
  for (const table of tables) {
    try {
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .limit(1);
      
      if (error) {
        console.log(`❌ ${table}: Does not exist`);
        console.log(`   Error: ${error.message}\n`);
      } else {
        console.log(`✅ ${table}: Exists and accessible`);
        console.log(`   Sample records: ${data?.length || 0}\n`);
      }
    } catch (err) {
      console.log(`❌ ${table}: Error - ${err.message}\n`);
    }
  }
  
  console.log('\n📋 To create the tables, run this SQL in Supabase Dashboard > SQL Editor:');
  console.log('   File: supabase/migrations/add_delivery_tables.sql\n');
}

checkDeliveryTables();
