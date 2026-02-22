-- Run this migration to add provider approval system
-- Execute this in your Supabase SQL editor or via migration

\i supabase/migrations/add_provider_approval_status.sql

-- Verify the migration
SELECT 
  column_name, 
  data_type, 
  column_default
FROM information_schema.columns
WHERE table_name = 'service_providers' 
  AND column_name = 'approval_status';

-- Check existing providers (should all be 'approved' now)
SELECT 
  id, 
  name, 
  email, 
  approval_status, 
  status, 
  created_at
FROM service_providers
ORDER BY created_at DESC;
