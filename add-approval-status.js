/**
 * Add Approval Status Column Migration
 * 
 * This script shows how to add the approval_status column to service_providers table.
 * This enables the admin approval workflow for new contractor registrations.
 * 
 * Usage: node add-approval-status.js
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');

async function addApprovalStatus() {
  console.log('🔧 Add Approval Status Column Migration\n');
  console.log('═'.repeat(60));
  
  const migrationFile = path.join(__dirname, '..', 'supabase', 'migrations', 'add_provider_approval_status.sql');
  
  if (!fs.existsSync(migrationFile)) {
    console.error('❌ Migration file not found:', migrationFile);
    return;
  }
  
  const sql = fs.readFileSync(migrationFile, 'utf8');
  
  console.log('\n📋 MIGRATION INSTRUCTIONS');
  console.log('─'.repeat(60));
  console.log('\nThis migration adds the approval_status column to enable admin approval workflow.');
  console.log('Follow these steps to apply the migration:\n');
  
  console.log('1️⃣  Go to your Supabase Dashboard');
  console.log('   → https://supabase.com/dashboard\n');
  
  console.log('2️⃣  Open your project\n');
  
  console.log('3️⃣  Navigate to: SQL Editor (in the left sidebar)\n');
  
  console.log('4️⃣  Click "New Query"\n');
  
  console.log('5️⃣  Copy and paste this SQL:\n');
  console.log('─'.repeat(60));
  console.log(sql);
  console.log('─'.repeat(60));
  
  console.log('\n6️⃣  Click "Run" to execute the SQL\n');
  
  console.log('✅ After running the SQL, you will have:');
  console.log('   • approval_status column (pending, approved, rejected, suspended)');
  console.log('   • Pending approvals section in admin panel');
  console.log('   • Admin review workflow for new contractors\n');
  
  console.log('⚠️  NOTE: The system works WITHOUT this column too!');
  console.log('   If you skip this migration:');
  console.log('   • New contractors will be auto-approved');
  console.log('   • No admin approval workflow');
  console.log('   • System remains fully functional\n');
  
  console.log('🔄 Alternative: Copy from file');
  console.log('   File location:', migrationFile);
  console.log('\n═'.repeat(60));
  console.log('\n💡 Restart your server after running the migration.\n');
}

addApprovalStatus();
