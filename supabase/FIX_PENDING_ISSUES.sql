-- ============================================================
-- COMPLETE FIX: Make pending issues visible to authorities
-- ============================================================
-- Run this ENTIRE script in Supabase SQL Editor
-- This fixes both the RLS policy issue and the type constraint

-- ============================================================
-- STEP 1: Fix type constraint to allow 'user_report'
-- ============================================================
ALTER TABLE public.user_reports 
DROP CONSTRAINT IF EXISTS user_reports_type_check;

ALTER TABLE public.user_reports 
ADD CONSTRAINT user_reports_type_check 
CHECK (type IN (
    'damage', 'injury', 'trapped', 'missing_person', 'resource_need',
    'road_blocked', 'utility_outage', 'suspicious_activity', 'other',
    'user_report'  -- Added for compatibility with MARKER_TYPES.USER_REPORT
));

-- ============================================================
-- STEP 2: Fix RLS policies to check role from profiles table
-- ============================================================
-- Drop old policies that check user_metadata.role
DROP POLICY IF EXISTS "Authorities can view all reports" ON public.user_reports;
DROP POLICY IF EXISTS "Authorities can update all reports" ON public.user_reports;

-- Create new policies that check role from profiles table
CREATE POLICY "Authorities can view all reports" ON public.user_reports
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority', 'emergency_services')
        )
    );

CREATE POLICY "Authorities can update all reports" ON public.user_reports
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority', 'emergency_services')
        )
    );

-- ============================================================
-- STEP 3: Verify the fixes
-- ============================================================
-- Check constraint
SELECT 
    conname AS constraint_name,
    pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'public.user_reports'::regclass
  AND conname = 'user_reports_type_check';

-- Check policies
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies
WHERE tablename = 'user_reports'
ORDER BY policyname;

-- ============================================================
-- STEP 4: Test query (run this as an authority user)
-- ============================================================
-- This should return all pending reports if you're logged in as authority
-- SELECT * FROM public.user_reports WHERE status = 'pending';

