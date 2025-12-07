-- ============================================================
-- ENABLE REAL-TIME FOR MARKERS TABLE
-- ============================================================
-- This script enables real-time subscriptions for the markers table
-- and ensures DELETE events are properly tracked
-- Run this in Supabase SQL Editor

-- Enable real-time for markers table (only if not already added)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
        AND schemaname = 'public' 
        AND tablename = 'markers'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.markers;
        RAISE NOTICE 'Added markers table to real-time publication';
    ELSE
        RAISE NOTICE 'Markers table is already in real-time publication';
    END IF;
END $$;

-- Set REPLICA IDENTITY to FULL for DELETE events
-- This ensures that DELETE events include the old row data
-- Only change if it's not already FULL
DO $$
BEGIN
    IF (SELECT relreplident FROM pg_class WHERE relname = 'markers') != 'f' THEN
        ALTER TABLE public.markers REPLICA IDENTITY FULL;
        RAISE NOTICE 'Set REPLICA IDENTITY to FULL for markers table';
    ELSE
        RAISE NOTICE 'REPLICA IDENTITY is already FULL for markers table';
    END IF;
END $$;

-- Verify real-time is enabled
SELECT 
    schemaname,
    tablename,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM pg_publication_tables 
            WHERE pubname = 'supabase_realtime' 
            AND schemaname = 'public' 
            AND tablename = 'markers'
        ) THEN 'Enabled'
        ELSE 'Disabled'
    END as realtime_status,
    (SELECT relreplident::text FROM pg_class WHERE relname = 'markers') as replica_identity
FROM pg_tables
WHERE schemaname = 'public' AND tablename = 'markers';

