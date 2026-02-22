// Quick test script to verify Supabase connection
require('dotenv').config();
const supabase = require('./supabaseClient');

async function testConnection() {
  console.log('\n🧪 Testing Supabase Connection...\n');
  
  // Test 1: List stores
  console.log('1. Fetching stores...');
  const { data: stores, error: fetchError } = await supabase.from('stores').select('*');
  if (fetchError) {
    console.error('❌ Fetch failed:', fetchError.message);
  } else {
    console.log(`✅ Found ${stores.length} stores`);
  }
  
  // Test 2: Create test store
  console.log('\n2. Creating test store...');
  const testStore = {
    name: 'Test Store ' + Date.now(),
    slug: 'test-' + Date.now(),
    description: 'Test description',
    owner: 'Test Owner',
    email: 'test@example.com',
    status: 'Active'
  };
  
  const { data: newStore, error: createError } = await supabase
    .from('stores')
    .insert(testStore)
    .select()
    .single();
    
  if (createError) {
    console.error('❌ Create failed:', createError.message);
  } else {
    console.log('✅ Store created:', newStore.id);
    
    // Test 3: Clean up
    console.log('\n3. Cleaning up test store...');
    const { error: deleteError } = await supabase
      .from('stores')
      .delete()
      .eq('id', newStore.id);
      
    if (deleteError) {
      console.error('❌ Delete failed:', deleteError.message);
    } else {
      console.log('✅ Test store deleted');
    }
  }
  
  console.log('\n✨ Connection test complete!\n');
}

testConnection().catch(console.error);
