require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Connect directly to Postgres using connection string
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || process.env.SUPABASE_DB_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

async function runServiceDeliveryMigration() {
  console.log('🚀 Running service delivery system migration...\n');
  
  const client = await pool.connect();
  
  try {
    const migrationPath = path.join(__dirname, '..', 'supabase', 'migrations', 'add_service_delivery_system.sql');
    
    if (!fs.existsSync(migrationPath)) {
      console.error(`❌ Migration file not found: ${migrationPath}`);
      return;
    }
    
    const sql = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('📄 Executing migration SQL...\n');
    
    await client.query(sql);
    
    console.log('✅ Migration completed successfully!\n');
    
    // Verify tables exist
    console.log('🔍 Verifying tables...\n');
    
    const tables = ['service_providers', 'delivery_requests', 'delivery_status_history', 'provider_ratings'];
    
    for (const table of tables) {
      const result = await client.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = $1
        );
      `, [table]);
      
      if (result.rows[0].exists) {
        console.log(`✅ ${table} table created successfully`);
      } else {
        console.log(`❌ ${table} table not found`);
      }
    }
    
    console.log('\n✨ Service delivery system is ready!\n');
    
  } catch (err) {
    console.error('❌ Migration error:', err.message);
    console.error('   Details:', err.detail || 'No additional details');
    console.error('\n💡 If you see a connection error, make sure DATABASE_URL or SUPABASE_DB_URL is set in your .env file');
    console.error('   You can find this in: Supabase Dashboard > Project Settings > Database > Connection string');
  } finally {
    client.release();
    await pool.end();
  }
}

runServiceDeliveryMigration();
