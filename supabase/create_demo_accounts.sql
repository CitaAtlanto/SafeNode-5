-- ============================================================
-- CREATE DEMO ACCOUNTS IN SUPABASE
-- ============================================================
-- This script creates demo accounts that can be used for live demos
-- These accounts will have proper Supabase authentication and can create markers/alerts
-- Run this in Supabase SQL Editor

-- Note: You need to create these users manually in Supabase Auth first, then run this script
-- OR use the Supabase Dashboard to create users with these emails and set their passwords

-- After creating users in Auth, update their profiles with the correct roles:

-- Demo Citizen Account
-- Email: demo-citizen@safenode.local
-- Password: 12345678
INSERT INTO public.profiles (id, email, full_name, role, phone)
SELECT 
    id,
    'demo-citizen@safenode.local',
    'Demo Citizen',
    'citizen',
    '+40700000001'
FROM auth.users
WHERE email = 'demo-citizen@safenode.local'
ON CONFLICT (id) DO UPDATE SET
    role = 'citizen',
    full_name = 'Demo Citizen';

-- Demo Authority Account
-- Email: demo-authority@safenode.local
-- Password: 12345678
INSERT INTO public.profiles (id, email, full_name, role, phone)
SELECT 
    id,
    'demo-authority@safenode.local',
    'Demo Authority',
    'authority',
    '+40700000002'
FROM auth.users
WHERE email = 'demo-authority@safenode.local'
ON CONFLICT (id) DO UPDATE SET
    role = 'authority',
    full_name = 'Demo Authority';

-- Demo Admin Account
-- Email: demo-admin@safenode.local
-- Password: 12345678
INSERT INTO public.profiles (id, email, full_name, role, phone)
SELECT 
    id,
    'demo-admin@safenode.local',
    'Demo Admin',
    'admin',
    '+40700000003'
FROM auth.users
WHERE email = 'demo-admin@safenode.local'
ON CONFLICT (id) DO UPDATE SET
    role = 'admin',
    full_name = 'Demo Admin';

-- Verify the demo accounts
SELECT 
    p.id,
    p.email,
    p.full_name,
    p.role,
    u.email_confirmed_at IS NOT NULL as email_verified
FROM public.profiles p
JOIN auth.users u ON u.id = p.id
WHERE p.email IN (
    'demo-citizen@safenode.local',
    'demo-authority@safenode.local',
    'demo-admin@safenode.local'
)
ORDER BY p.role;

