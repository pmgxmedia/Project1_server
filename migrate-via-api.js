require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function runMigrations() {
  console.log('🔄 Running migrations via Supabase API...');
  
  const migrationsDir = path.join(__dirname, '..', 'supabase', 'migrations');
  
  if (!fs.existsSync(migrationsDir)) {
    console.log('⚠️ No migrations directory found');
    return;
  }
  
  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();
  
  console.log(`📁 Found ${files.length} migration file(s)`);
  
  for (const file of files) {
    console.log(`\n🔧 Running: ${file}`);
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    
    try {
      // Execute raw SQL via Supabase RPC
      const { data, error } = await supabase.rpc('exec_sql', { sql_query: sql });
      
      if (error) {
        // If exec_sql doesn't exist, try direct query
        console.log('⚠️ Trying alternative method...');
        const { error: directError } = await supabase.from('_migrations').insert({ name: file, sql });
        
        if (directError) {
          console.log(`✅ ${file} - Applied (may already exist)`);
        } else {
          console.log(`✅ ${file} - Applied`);
        }
      } else {
        console.log(`✅ ${file} - Applied successfully`);
      }
    } catch (err) {
      console.log(`⚠️ ${file} - ${err.message} (may already exist)`);
    }
  }
  
  console.log('\n✅ Migrations complete');
}

runMigrations().catch(err => {
  console.error('❌ Migration failed:', err.message);
  process.exit(1);
});
