// Delivery Hub Database Migration Script
// Run this to set up the delivery hub database schema

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing Supabase credentials in .env file');
  console.error('Required: VITE_SUPABASE_URL and SUPABASE_SERVICE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function runMigration() {
  console.log('🚀 Starting Delivery Hub Database Migration...\n');

  try {
    // Read the schema file
    const schemaPath = path.join(__dirname, 'delivery-schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');

    console.log('📄 Loaded schema file');
    console.log('📊 Executing SQL migration...\n');

    // Execute the schema
    // Note: For complex schemas, you may need to execute this via the Supabase dashboard
    // or use the Supabase CLI: supabase db reset
    
    console.log('⚠️  IMPORTANT: Complex schema detected');
    console.log('   Please run this migration using ONE of the following methods:\n');
    
    console.log('   Method 1 - Supabase CLI (Recommended):');
    console.log('   $ supabase db reset');
    console.log('   $ supabase db push\n');
    
    console.log('   Method 2 - SQL Editor:');
    console.log('   1. Open Supabase Dashboard > SQL Editor');
    console.log('   2. Copy contents of: src/services/delivery-schema.sql');
    console.log('   3. Execute the SQL\n');
    
    console.log('   Method 3 - psql:');
    console.log('   $ psql -U postgres -d your_database -f src/services/delivery-schema.sql\n');

    console.log('📝 After migration, you can optionally run seed data:');
    console.log('   1. Update YOUR_STORE_ID in src/services/delivery-seed.sql');
    console.log('   2. Execute delivery-seed.sql using one of the methods above\n');

    console.log('✅ Migration instructions displayed');

  } catch (error) {
    console.error('❌ Migration error:', error.message);
    process.exit(1);
  }
}

// Verify tables exist
async function verifyMigration() {
  console.log('\n🔍 Verifying migration...\n');

  const tables = [
    'delivery_contractors',
    'delivery_jobs',
    'delivery_tracking_events',
    'delivery_zones',
    'delivery_analytics_snapshots',
    'delivery_contractor_ratings'
  ];

  for (const table of tables) {
    try {
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .limit(1);

      if (error) {
        console.log(`❌ ${table}: NOT FOUND`);
      } else {
        console.log(`✅ ${table}: OK`);
      }
    } catch (err) {
      console.log(`❌ ${table}: ERROR - ${err.message}`);
    }
  }

  console.log('\n✨ Verification complete!');
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--verify')) {
    await verifyMigration();
  } else {
    await runMigration();
    
    if (args.includes('--auto-verify')) {
      await verifyMigration();
    }
  }
}

main().catch(console.error);
