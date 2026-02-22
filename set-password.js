require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const bcrypt = require('bcrypt');
const readline = require('readline');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function setPassword() {
  console.log('🔐 Set Password for Existing Store\n');
  
  try {
    // List stores
    const { data: stores, error } = await supabase
      .from('stores')
      .select('id, name, email, slug')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    if (!stores || stores.length === 0) {
      console.log('⚠️ No stores found');
      rl.close();
      return;
    }
    
    console.log('Available stores:\n');
    stores.forEach((store, index) => {
      console.log(`${index + 1}. ${store.name} (${store.email || store.slug})`);
    });
    
    const choice = await question('\nSelect store number: ');
    const storeIndex = parseInt(choice) - 1;
    
    if (storeIndex < 0 || storeIndex >= stores.length) {
      console.log('❌ Invalid selection');
      rl.close();
      return;
    }
    
    const selectedStore = stores[storeIndex];
    const password = await question('Enter new password (min 8 characters): ');
    
    if (password.length < 8) {
      console.log('❌ Password must be at least 8 characters');
      rl.close();
      return;
    }
    
    console.log('\n🔐 Hashing password...');
    const hashedPassword = await bcrypt.hash(password, 10);
    
    console.log('💾 Updating store...');
    const { error: updateError } = await supabase
      .from('stores')
      .update({ password: hashedPassword })
      .eq('id', selectedStore.id);
    
    if (updateError) throw updateError;
    
    console.log('\n✅ Password set successfully!');
    console.log(`\nYou can now login with:`);
    console.log(`Email: ${selectedStore.email || 'N/A'}`);
    console.log(`Store ID: ${selectedStore.slug || 'N/A'}`);
    console.log(`Password: ${password}`);
    
  } catch (err) {
    console.error('❌ Error:', err.message);
  } finally {
    rl.close();
  }
}

setPassword();
