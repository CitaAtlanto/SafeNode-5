-- ============================================================
-- FIX: Update RLS policies for user_reports to check role from profiles table
-- ============================================================
-- This fixes the issue where authorities cannot see user reports
-- Run this in Supabase SQL Editor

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

-- Verify the policies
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

