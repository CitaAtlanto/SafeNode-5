-- ============================================================
-- FIX MARKERS VISIBILITY - Ensure all authenticated users can see markers
-- ============================================================
-- This script ensures that all authenticated users can view markers created by others
-- Run this in Supabase SQL Editor

-- The existing policy "Authenticated users can view all markers" should already work
-- But let's verify and ensure it's correct

-- Drop and recreate to ensure it's correct
DROP POLICY IF EXISTS "Authenticated users can view all markers" ON public.markers;
CREATE POLICY "Authenticated users can view all markers" ON public.markers
    FOR SELECT USING (auth.role() = 'authenticated');

-- Also ensure the "Anyone can view active markers" policy is working
DROP POLICY IF EXISTS "Anyone can view active markers" ON public.markers;
CREATE POLICY "Anyone can view active markers" ON public.markers
    FOR SELECT USING (status = 'active' OR status = 'verified');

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
WHERE tablename = 'markers'
ORDER BY policyname;

