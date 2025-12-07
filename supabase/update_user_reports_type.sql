-- ============================================================
-- UPDATE: Add 'user_report' type to user_reports table
-- ============================================================
-- This fixes the constraint violation error when submitting reports
-- Run this in Supabase SQL Editor

-- Drop the old constraint
ALTER TABLE public.user_reports 
DROP CONSTRAINT IF EXISTS user_reports_type_check;

-- Add new constraint with 'user_report' included
ALTER TABLE public.user_reports 
ADD CONSTRAINT user_reports_type_check 
CHECK (type IN (
    'damage', 'injury', 'trapped', 'missing_person', 'resource_need',
    'road_blocked', 'utility_outage', 'suspicious_activity', 'other',
    'user_report'  -- Added for compatibility with MARKER_TYPES.USER_REPORT
));

-- Verify the constraint
SELECT 
    conname AS constraint_name,
    pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'public.user_reports'::regclass
  AND conname = 'user_reports_type_check';

