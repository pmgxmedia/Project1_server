require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function runMigration() {
  console.log('🚀 Running service delivery system migration...\n');
  
  try {
    const migrationPath = path.join(__dirname, '..', 'supabase', 'migrations', 'add_service_delivery_system.sql');
    
    if (!fs.existsSync(migrationPath)) {
      console.error(`❌ Migration file not found: ${migrationPath}`);
      return;
    }
    
    const sql = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('📄 Migration file loaded successfully');
    console.log('⚠️  Note: You need to run this SQL in Supabase Dashboard > SQL Editor');
    console.log('   (Supabase JS client cannot execute raw DDL statements)\n');
    
    console.log('📋 SQL Preview (first 500 chars):');
    console.log('─'.repeat(60));
    console.log(sql.substring(0, 500) + '...\n');
    
    console.log('✅ To complete the migration:');
    console.log('   1. Go to your Supabase Dashboard');
    console.log('   2. Navigate to SQL Editor');
    console.log('   3. Copy and paste the contents from:');
    console.log(`      ${migrationPath}`);
    console.log('   4. Run the SQL\n');
    
    // Try to check if tables exist (this will fail if they don't, which is expected)
    console.log('🔍 Checking if tables already exist...\n');
    
    const { error: spError } = await supabase
      .from('service_providers')
      .select('id')
      .limit(1);
    
    const { error: drError } = await supabase
      .from('delivery_requests')
      .select('id')
      .limit(1);
    
    if (!spError && !drError) {
      console.log('✅ Tables already exist! Migration not needed.\n');
    } else {
      console.log('❌ Tables do not exist yet. Please run the migration SQL.\n');
    }
    
  } catch (err) {
    console.error('❌ Error:', err.message);
  }
}

runMigration();
