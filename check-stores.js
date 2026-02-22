require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function checkStores() {
  console.log('🔍 Checking stores in database...\n');
  
  try {
    const { data: stores, error } = await supabase
      .from('stores')
      .select('id, name, email, slug, owner, password, created_at')
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error('❌ Error:', error.message);
      return;
    }
    
    if (!stores || stores.length === 0) {
      console.log('⚠️ No stores found in database');
      return;
    }
    
    console.log(`Found ${stores.length} store(s):\n`);
    
    stores.forEach((store, index) => {
      console.log(`${index + 1}. ${store.name}`);
      console.log(`   Email: ${store.email || 'N/A'}`);
      console.log(`   Slug: ${store.slug || 'N/A'}`);
      console.log(`   Owner: ${store.owner || 'N/A'}`);
      console.log(`   Has Password: ${store.password ? '✅ Yes' : '❌ No'}`);
      console.log(`   Created: ${store.created_at}`);
      console.log('');
    });
    
    const withoutPassword = stores.filter(s => !s.password);
    if (withoutPassword.length > 0) {
      console.log(`⚠️ ${withoutPassword.length} store(s) don't have a password set.`);
      console.log('These stores need to be updated with passwords to allow login.\n');
    }
    
  } catch (err) {
    console.error('❌ Error:', err.message);
  }
}

checkStores();
