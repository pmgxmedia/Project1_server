import { createClient } from '@supabase/supabase-js'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Load Supabase credentials
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://aqnniyovfzembaqtldhf.supabase.co'
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_SERVICE_KEY) {
  console.error('❌ Error: SUPABASE_SERVICE_ROLE_KEY environment variable is required')
  console.log('\n💡 Set it with:')
  console.log('   $env:SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

async function applyMigration() {
  try {
    console.log('📋 Reading migration file...')
    const migrationPath = path.join(__dirname, '../supabase/migrations/add_delivery_providers.sql')
    const sql = fs.readFileSync(migrationPath, 'utf8')
    
    console.log('🚀 Applying migration to create delivery_providers tables...')
    console.log('   This will create:')
    console.log('   - delivery_providers table')
    console.log('   - delivery_requests table')
    console.log('   - delivery_request_history table')
    console.log('   - Related triggers and functions\n')
    
    // Execute the SQL
    const { data, error } = await supabase.rpc('exec_sql', { sql_query: sql })
    
    if (error) {
      // If exec_sql doesn't exist, we need to run it differently
      if (error.code === '42883') {
        console.log('⚠️  Direct SQL execution not available via RPC')
        console.log('📝 Please apply migration manually using option B below\n')
        throw new Error('Use Supabase SQL Editor to run the migration')
      }
      throw error
    }
    
    console.log('✅ Migration applied successfully!')
    console.log('\n🔍 Verifying tables...')
    
    // Verify the tables were created
    const { data: providers, error: provError } = await supabase
      .from('delivery_providers')
      .select('count')
      .limit(1)
    
    const { data: requests, error: reqError } = await supabase
      .from('delivery_requests')
      .select('count')
      .limit(1)
    
    if (!provError && !reqError) {
      console.log('✅ Tables verified successfully!')
      console.log('   - delivery_providers: Ready')
      console.log('   - delivery_requests: Ready')
      console.log('\n🎉 You can now allocate delivery jobs!')
    } else {
      console.log('⚠️  Tables may need manual verification')
      if (provError) console.log('   delivery_providers error:', provError.message)
      if (reqError) console.log('   delivery_requests error:', reqError.message)
    }
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message)
    console.log('\n📝 Manual Migration Required - See instructions below')
    process.exit(1)
  }
}

console.log('╔═══════════════════════════════════════════════════════════╗')
console.log('║   Delivery Providers Migration Script                    ║')
console.log('╚═══════════════════════════════════════════════════════════╝\n')

applyMigration()
