-- ============================================================
-- FIX RLS POLICIES FOR AFFECTED_AREAS
-- ============================================================
-- This fixes the issue where authorities cannot create affected areas
-- Run this in Supabase SQL Editor

-- Drop old policies that check user_metadata.role
DROP POLICY IF EXISTS "Authorities can manage affected areas" ON public.affected_areas;

-- Create new policy that checks role from profiles table
CREATE POLICY "Authorities can manage affected areas" ON public.affected_areas
    FOR ALL USING (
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
WHERE tablename = 'affected_areas'
ORDER BY policyname;

