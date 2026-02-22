require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function addPhoneColumn() {
  console.log('🔧 Adding phone column to stores table...');
  
  try {
    // Try to add the column via a simple update
    // First, let's check if we can query the table
    const { data: stores, error } = await supabase
      .from('stores')
      .select('id, owner, email, phone')
      .limit(1);
    
    if (error) {
      console.log('⚠️ Error checking stores table:', error.message);
      console.log('\n📋 Please run this SQL manually in Supabase Dashboard > SQL Editor:');
      console.log('ALTER TABLE stores ADD COLUMN IF NOT EXISTS phone text;');
      return;
    }
    
    if (stores && stores.length > 0 && 'phone' in stores[0]) {
      console.log('✅ Phone column already exists!');
    } else {
      console.log('⚠️ Phone column may not exist');
      console.log('\n📋 Please run this SQL manually in Supabase Dashboard > SQL Editor:');
      console.log('ALTER TABLE stores ADD COLUMN IF NOT EXISTS phone text;');
    }
  } catch (err) {
    console.error('❌ Error:', err.message);
  }
}

addPhoneColumn();
