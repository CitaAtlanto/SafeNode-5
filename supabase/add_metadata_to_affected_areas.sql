-- ============================================================
-- ADD METADATA COLUMN TO AFFECTED_AREAS TABLE
-- ============================================================
-- This script adds the metadata JSONB column to store epicenterRadius, innerRadius, etc.
-- Run this in Supabase SQL Editor

-- Add metadata column if it doesn't exist
ALTER TABLE public.affected_areas 
ADD COLUMN IF NOT EXISTS metadata JSONB;

-- Update existing affected areas to have default metadata
UPDATE public.affected_areas
SET metadata = jsonb_build_object(
    'epicenterRadius', 500,
    'innerRadius', 1000,
    'middleRadius', 2000,
    'outerRadius', 5000
)
WHERE metadata IS NULL;

-- Verify the column has been added
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'affected_areas' AND column_name = 'metadata';

