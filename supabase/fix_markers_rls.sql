-- ============================================================
-- FIX: Update RLS policies for markers to check role from profiles table
-- ============================================================
-- This fixes the issue where authorities cannot create markers
-- Run this in Supabase SQL Editor

-- Drop old policies that check user_metadata.role
DROP POLICY IF EXISTS "Authorities can insert markers" ON public.markers;
DROP POLICY IF EXISTS "Authorities can update markers" ON public.markers;
DROP POLICY IF EXISTS "Authorities can delete markers" ON public.markers;

-- Create new policies that check role from profiles table
CREATE POLICY "Authorities can insert markers" ON public.markers
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority', 'emergency_services')
        )
    );

CREATE POLICY "Authorities can update markers" ON public.markers
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority', 'emergency_services')
        )
    );

CREATE POLICY "Authorities can delete markers" ON public.markers
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority')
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
WHERE tablename = 'markers'
ORDER BY policyname;

