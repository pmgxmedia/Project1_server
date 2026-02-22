require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

async function run() {
  const DATABASE_URL = process.env.DATABASE_URL;
  if (!DATABASE_URL) {
    console.error('Missing DATABASE_URL in environment. Set DATABASE_URL to your Supabase Postgres connection string.');
    process.exit(1);
  }

  const client = new Client({ connectionString: DATABASE_URL });
  try {
    console.log('Connecting to database...');
    await client.connect();
    
    // Run main schema
    const schemaPath = path.join(__dirname, '..', 'supabase', 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      console.log('Running schema.sql...');
      const sql = fs.readFileSync(schemaPath, 'utf8');
      const statements = sql
        .split(/;\s*\n/)
        .map(s => s.trim())
        .filter(s => s.length > 0);

      for (const stmt of statements) {
        try {
          await client.query(stmt);
        } catch (err) {
          console.error('Error running statement:', stmt.substring(0, 120));
          console.error(err.message || err);
        }
      }
      console.log('✅ Schema applied.');
    }
    
    // Run migrations
    const migrationsDir = path.join(__dirname, '..', 'supabase', 'migrations');
    if (fs.existsSync(migrationsDir)) {
      console.log('Running migrations...');
      const migrationFiles = fs.readdirSync(migrationsDir)
        .filter(f => f.endsWith('.sql'))
        .sort();
      
      for (const file of migrationFiles) {
        console.log(`  Running ${file}...`);
        const migrationPath = path.join(migrationsDir, file);
        const sql = fs.readFileSync(migrationPath, 'utf8');
        const statements = sql
          .split(/;\s*\n/)
          .map(s => s.trim())
          .filter(s => s.length > 0 && !s.startsWith('--'));

        for (const stmt of statements) {
          try {
            await client.query(stmt);
          } catch (err) {
            console.error(`  Error in ${file}:`, err.message);
          }
        }
      }
      console.log('✅ Migrations completed.');
    }

  } catch (err) {
    console.error('Migration error', err);
  } finally {
    await client.end();
    process.exit(0);
  }
}

run();
