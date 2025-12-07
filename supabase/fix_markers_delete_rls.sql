-- ============================================================
-- FIX: Ensure authorities can delete markers
-- ============================================================
-- This script ensures that authorities can delete markers from the database
-- Run this in Supabase SQL Editor

-- Drop existing delete policy
DROP POLICY IF EXISTS "Authorities can delete markers" ON public.markers;

-- Create new delete policy that allows admin and authority to delete markers
CREATE POLICY "Authorities can delete markers" ON public.markers
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority', 'emergency_services')
        )
    );

-- Also allow users to delete their own markers
CREATE POLICY "Users can delete their own markers" ON public.markers
    FOR DELETE USING (
        created_by = auth.uid()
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
WHERE tablename = 'markers' AND cmd = 'DELETE'
ORDER BY policyname;

