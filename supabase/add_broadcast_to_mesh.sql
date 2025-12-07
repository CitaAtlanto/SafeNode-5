-- ============================================================
-- ADD broadcastToMesh COLUMN TO ALERTS TABLE
-- ============================================================
-- This allows alerts to specify if they should be broadcasted via mesh network
-- Run this in Supabase SQL Editor

-- Add broadcastToMesh column to alerts table
ALTER TABLE public.alerts 
ADD COLUMN IF NOT EXISTS broadcast_to_mesh BOOLEAN DEFAULT false;

-- Add comment to explain the column
COMMENT ON COLUMN public.alerts.broadcast_to_mesh IS 'Whether this alert should be broadcasted via Bluetooth mesh network for offline propagation';

-- Update existing alerts to have broadcast_to_mesh = false by default
UPDATE public.alerts 
SET broadcast_to_mesh = false 
WHERE broadcast_to_mesh IS NULL;

-- Verify the column was added
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'alerts' AND column_name = 'broadcast_to_mesh';

