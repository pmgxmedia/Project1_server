require('dotenv').config();
const supabase = require('./supabaseClient');

async function verifyTables() {
  console.log('🔍 Verifying Service Delivery Tables\n');
  console.log('═'.repeat(60));
  
  const checks = [
    { table: 'service_providers', description: 'Service providers accounts' },
    { table: 'delivery_requests', description: 'Delivery requests' },
    { table: 'delivery_status_history', description: 'Status history log' },
    { table: 'provider_ratings', description: 'Provider ratings' }
  ];
  
  let allGood = true;
  
  for (const check of checks) {
    try {
      const { data, error, count } = await supabase
        .from(check.table)
        .select('*', { count: 'exact', head: true });
      
      if (error) {
        console.log(`❌ ${check.table}`);
        console.log(`   Error: ${error.message}`);
        allGood = false;
      } else {
        console.log(`✅ ${check.table} (${count || 0} records)`);
        console.log(`   ${check.description}`);
      }
    } catch (err) {
      console.log(`❌ ${check.table}`);
      console.log(`   Error: ${err.message}`);
      allGood = false;
    }
    console.log('');
  }
  
  console.log('═'.repeat(60));
  
  if (allGood) {
    console.log('\n✅ All tables are set up correctly!');
    console.log('   You can now test the registration endpoint.\n');
  } else {
    console.log('\n❌ Some tables are missing or have errors.');
    console.log('   Please run the migration SQL in Supabase Dashboard.\n');
  }
}

verifyTables();
