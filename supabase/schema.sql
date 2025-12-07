-- ============================================================
-- SWARMNODE - Supabase Database Schema
-- Crisis Response System
-- ============================================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis"; -- For geospatial features

-- ============================================================
-- PROFILES TABLE (extends Supabase auth.users)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    full_name TEXT,
    phone TEXT,
    role TEXT DEFAULT 'citizen' CHECK (role IN ('citizen', 'authority', 'admin', 'emergency_services')),
    avatar_url TEXT,
    location_sharing BOOLEAN DEFAULT true,
    notifications_enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Policies for profiles
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles" ON public.profiles
    FOR SELECT USING (
        -- Use JWT metadata to avoid recursion (don't read from profiles table)
        (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'authority', 'emergency_services')
    );

-- Function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, phone, role)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
        COALESCE(NEW.raw_user_meta_data->>'phone', ''),
        COALESCE(NEW.raw_user_meta_data->>'role', 'citizen')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for new user
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- MARKERS TABLE (Emergency points, shelters, hazards, etc.)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.markers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type TEXT NOT NULL CHECK (type IN (
        'medical', 'shelter', 'hazard', 'warning', 'food', 'water', 
        'power', 'communication', 'evacuation', 'authority', 'user_report'
    )),
    title TEXT NOT NULL,
    description TEXT,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    location GEOGRAPHY(POINT, 4326), -- PostGIS point for geo queries
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'disabled', 'pending', 'verified')),
    severity TEXT CHECK (severity IN ('critical', 'high', 'medium', 'low', 'info')),
    capacity INTEGER, -- For shelters
    current_occupancy INTEGER,
    contact_info TEXT,
    operating_hours TEXT,
    created_by UUID REFERENCES public.profiles(id),
    verified_by UUID REFERENCES public.profiles(id),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create spatial index
CREATE INDEX IF NOT EXISTS markers_location_idx ON public.markers USING GIST(location);
CREATE INDEX IF NOT EXISTS markers_type_idx ON public.markers(type);
CREATE INDEX IF NOT EXISTS markers_status_idx ON public.markers(status);

-- Enable RLS
ALTER TABLE public.markers ENABLE ROW LEVEL SECURITY;

-- Policies for markers
DROP POLICY IF EXISTS "Anyone can view active markers" ON public.markers;
CREATE POLICY "Anyone can view active markers" ON public.markers
    FOR SELECT USING (status = 'active' OR status = 'verified');

DROP POLICY IF EXISTS "Authenticated users can view all markers" ON public.markers;
CREATE POLICY "Authenticated users can view all markers" ON public.markers
    FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Authorities can insert markers" ON public.markers;
CREATE POLICY "Authorities can insert markers" ON public.markers
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority', 'emergency_services')
        )
    );

DROP POLICY IF EXISTS "Citizens can insert user_report markers" ON public.markers;
CREATE POLICY "Citizens can insert user_report markers" ON public.markers
    FOR INSERT WITH CHECK (
        auth.role() = 'authenticated' AND type = 'user_report'
    );

DROP POLICY IF EXISTS "Authorities can update markers" ON public.markers;
CREATE POLICY "Authorities can update markers" ON public.markers
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority', 'emergency_services')
        )
    );

DROP POLICY IF EXISTS "Authorities can delete markers" ON public.markers;
CREATE POLICY "Authorities can delete markers" ON public.markers
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority')
        )
    );

-- Function to auto-update location geography
CREATE OR REPLACE FUNCTION update_marker_location()
RETURNS TRIGGER AS $$
BEGIN
    NEW.location := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_marker_location ON public.markers;
CREATE TRIGGER set_marker_location
    BEFORE INSERT OR UPDATE ON public.markers
    FOR EACH ROW EXECUTE FUNCTION update_marker_location();

-- ============================================================
-- ALERTS TABLE (Emergency broadcasts)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type TEXT NOT NULL CHECK (type IN (
        'earthquake', 'flood', 'fire', 'storm', 'chemical', 'nuclear',
        'terrorist', 'evacuation', 'shelter', 'all_clear', 'general'
    )),
    severity TEXT NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low', 'info')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    instructions TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    radius INTEGER, -- Affected area radius in meters
    location GEOGRAPHY(POINT, 4326),
    active BOOLEAN DEFAULT true,
    expires_at TIMESTAMPTZ,
    broadcast_to_mesh BOOLEAN DEFAULT false, -- Whether to broadcast via Bluetooth mesh network
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS alerts_type_idx ON public.alerts(type);
CREATE INDEX IF NOT EXISTS alerts_severity_idx ON public.alerts(severity);
CREATE INDEX IF NOT EXISTS alerts_active_idx ON public.alerts(active);
CREATE INDEX IF NOT EXISTS alerts_location_idx ON public.alerts USING GIST(location);

-- Enable RLS
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;

-- Policies for alerts
DROP POLICY IF EXISTS "Anyone can view active alerts" ON public.alerts;
CREATE POLICY "Anyone can view active alerts" ON public.alerts
    FOR SELECT USING (active = true);

DROP POLICY IF EXISTS "Authenticated users can view all alerts" ON public.alerts;
CREATE POLICY "Authenticated users can view all alerts" ON public.alerts
    FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Authorities can manage alerts" ON public.alerts;
CREATE POLICY "Authorities can manage alerts" ON public.alerts
    FOR ALL USING (
        (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'authority', 'emergency_services')
    );

-- Update trigger
CREATE OR REPLACE FUNCTION update_alert_location()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
        NEW.location := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
    END IF;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_alert_location ON public.alerts;
CREATE TRIGGER set_alert_location
    BEFORE INSERT OR UPDATE ON public.alerts
    FOR EACH ROW EXECUTE FUNCTION update_alert_location();

-- ============================================================
-- CONVERSATIONS TABLE (Chat between citizens and authorities)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id),
    authority_id UUID REFERENCES public.profiles(id),
    subject TEXT,
    status TEXT DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
    priority TEXT DEFAULT 'normal' CHECK (priority IN ('urgent', 'high', 'normal', 'low')),
    related_marker_id UUID REFERENCES public.markers(id),
    related_alert_id UUID REFERENCES public.alerts(id),
    last_message_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS conversations_user_idx ON public.conversations(user_id);
CREATE INDEX IF NOT EXISTS conversations_authority_idx ON public.conversations(authority_id);
CREATE INDEX IF NOT EXISTS conversations_status_idx ON public.conversations(status);

-- Enable RLS
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

-- Policies for conversations
DROP POLICY IF EXISTS "Users can view their own conversations" ON public.conversations;
CREATE POLICY "Users can view their own conversations" ON public.conversations
    FOR SELECT USING (auth.uid() = user_id OR auth.uid() = authority_id);

DROP POLICY IF EXISTS "Authorities can view all conversations" ON public.conversations;
CREATE POLICY "Authorities can view all conversations" ON public.conversations
    FOR SELECT USING (
        (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'authority', 'emergency_services')
    );

DROP POLICY IF EXISTS "Authenticated users can create conversations" ON public.conversations;
CREATE POLICY "Authenticated users can create conversations" ON public.conversations
    FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Participants can update conversations" ON public.conversations;
CREATE POLICY "Participants can update conversations" ON public.conversations
    FOR UPDATE USING (auth.uid() = user_id OR auth.uid() = authority_id);

-- ============================================================
-- MESSAGES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES public.profiles(id),
    content TEXT NOT NULL,
    message_type TEXT DEFAULT 'text' CHECK (message_type IN ('text', 'location', 'image', 'alert', 'status_update')),
    metadata JSONB,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS messages_conversation_idx ON public.messages(conversation_id);
CREATE INDEX IF NOT EXISTS messages_sender_idx ON public.messages(sender_id);
CREATE INDEX IF NOT EXISTS messages_created_at_idx ON public.messages(created_at);

-- Enable RLS
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Policies for messages
DROP POLICY IF EXISTS "Conversation participants can view messages" ON public.messages;
CREATE POLICY "Conversation participants can view messages" ON public.messages
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.conversations 
            WHERE id = conversation_id 
            AND (user_id = auth.uid() OR authority_id = auth.uid())
        )
    );

DROP POLICY IF EXISTS "Authorities can view all messages" ON public.messages;
CREATE POLICY "Authorities can view all messages" ON public.messages
    FOR SELECT USING (
        (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'authority')
    );

DROP POLICY IF EXISTS "Conversation participants can send messages" ON public.messages;
CREATE POLICY "Conversation participants can send messages" ON public.messages
    FOR INSERT WITH CHECK (
        auth.uid() = sender_id AND
        EXISTS (
            SELECT 1 FROM public.conversations 
            WHERE id = conversation_id 
            AND (user_id = auth.uid() OR authority_id = auth.uid())
        )
    );

-- Update conversation last_message_at on new message
CREATE OR REPLACE FUNCTION update_conversation_last_message()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE public.conversations 
    SET last_message_at = NOW(), updated_at = NOW()
    WHERE id = NEW.conversation_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_new_message ON public.messages;
CREATE TRIGGER on_new_message
    AFTER INSERT ON public.messages
    FOR EACH ROW EXECUTE FUNCTION update_conversation_last_message();

-- ============================================================
-- AFFECTED AREAS TABLE (Danger zones, evacuation areas)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.affected_areas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    description TEXT,
    type TEXT NOT NULL CHECK (type IN ('danger', 'evacuation', 'quarantine', 'safe', 'monitored')),
    severity TEXT CHECK (severity IN ('critical', 'high', 'medium', 'low')),
    center_latitude DOUBLE PRECISION NOT NULL,
    center_longitude DOUBLE PRECISION NOT NULL,
    radius INTEGER NOT NULL, -- meters (main radius, largest of all zones)
    metadata JSONB, -- Store epicenterRadius, innerRadius, middleRadius, outerRadius here
    polygon GEOGRAPHY(POLYGON, 4326), -- For complex shapes
    active BOOLEAN DEFAULT true,
    related_alert_id UUID REFERENCES public.alerts(id),
    created_by UUID REFERENCES public.profiles(id),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS affected_areas_type_idx ON public.affected_areas(type);
CREATE INDEX IF NOT EXISTS affected_areas_active_idx ON public.affected_areas(active);

-- Enable RLS
ALTER TABLE public.affected_areas ENABLE ROW LEVEL SECURITY;

-- Policies for affected areas
DROP POLICY IF EXISTS "Anyone can view active affected areas" ON public.affected_areas;
CREATE POLICY "Anyone can view active affected areas" ON public.affected_areas
    FOR SELECT USING (active = true);

DROP POLICY IF EXISTS "Authorities can manage affected areas" ON public.affected_areas;
CREATE POLICY "Authorities can manage affected areas" ON public.affected_areas
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority', 'emergency_services')
        )
    );

-- ============================================================
-- USER REPORTS TABLE (Citizen problem reports)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.user_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id),
    type TEXT NOT NULL CHECK (type IN (
        'damage', 'injury', 'trapped', 'missing_person', 'resource_need',
        'road_blocked', 'utility_outage', 'suspicious_activity', 'other',
        'user_report'  -- Added for compatibility with MARKER_TYPES.USER_REPORT
    )),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    location GEOGRAPHY(POINT, 4326),
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'verified', 'resolved', 'rejected')),
    priority TEXT DEFAULT 'normal' CHECK (priority IN ('critical', 'high', 'normal', 'low')),
    images TEXT[], -- Array of storage URLs
    verified_by UUID REFERENCES public.profiles(id),
    assigned_to UUID REFERENCES public.profiles(id),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

-- Indexes
CREATE INDEX IF NOT EXISTS user_reports_user_idx ON public.user_reports(user_id);
CREATE INDEX IF NOT EXISTS user_reports_status_idx ON public.user_reports(status);
CREATE INDEX IF NOT EXISTS user_reports_type_idx ON public.user_reports(type);
CREATE INDEX IF NOT EXISTS user_reports_location_idx ON public.user_reports USING GIST(location);

-- Enable RLS
ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;

-- Policies for user reports
DROP POLICY IF EXISTS "Users can view their own reports" ON public.user_reports;
CREATE POLICY "Users can view their own reports" ON public.user_reports
    FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Authorities can view all reports" ON public.user_reports;
CREATE POLICY "Authorities can view all reports" ON public.user_reports
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority', 'emergency_services')
        )
    );

DROP POLICY IF EXISTS "Authenticated users can create reports" ON public.user_reports;
CREATE POLICY "Authenticated users can create reports" ON public.user_reports
    FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their pending reports" ON public.user_reports;
CREATE POLICY "Users can update their pending reports" ON public.user_reports
    FOR UPDATE USING (auth.uid() = user_id AND status = 'pending');

DROP POLICY IF EXISTS "Authorities can update all reports" ON public.user_reports;
CREATE POLICY "Authorities can update all reports" ON public.user_reports
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority', 'emergency_services')
        )
    );

-- Location update trigger
CREATE OR REPLACE FUNCTION update_report_location()
RETURNS TRIGGER AS $$
BEGIN
    NEW.location := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_report_location ON public.user_reports;
CREATE TRIGGER set_report_location
    BEFORE INSERT OR UPDATE ON public.user_reports
    FOR EACH ROW EXECUTE FUNCTION update_report_location();

-- ============================================================
-- GEOFENCES TABLE (For notifications when entering/exiting areas)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.geofences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    description TEXT,
    type TEXT NOT NULL CHECK (type IN ('alert', 'safety', 'restricted', 'monitoring')),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    radius INTEGER NOT NULL, -- meters
    active BOOLEAN DEFAULT true,
    notification_message TEXT,
    related_alert_id UUID REFERENCES public.alerts(id),
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.geofences ENABLE ROW LEVEL SECURITY;

-- Policies for geofences
DROP POLICY IF EXISTS "Anyone can view active geofences" ON public.geofences;
CREATE POLICY "Anyone can view active geofences" ON public.geofences
    FOR SELECT USING (active = true);

DROP POLICY IF EXISTS "Authorities can manage geofences" ON public.geofences;
CREATE POLICY "Authorities can manage geofences" ON public.geofences
    FOR ALL USING (
        (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'authority')
    );

-- ============================================================
-- USER LOCATIONS TABLE (For tracking during emergencies - opt-in)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.user_locations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    location GEOGRAPHY(POINT, 4326),
    accuracy DOUBLE PRECISION,
    battery_level INTEGER,
    network_status TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS user_locations_user_idx ON public.user_locations(user_id);
CREATE INDEX IF NOT EXISTS user_locations_created_idx ON public.user_locations(created_at DESC);
CREATE INDEX IF NOT EXISTS user_locations_location_idx ON public.user_locations USING GIST(location);

-- Enable RLS
ALTER TABLE public.user_locations ENABLE ROW LEVEL SECURITY;

-- Policies for user locations
DROP POLICY IF EXISTS "Users can insert their own location" ON public.user_locations;
CREATE POLICY "Users can insert their own location" ON public.user_locations
    FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view their own location history" ON public.user_locations;
CREATE POLICY "Users can view their own location history" ON public.user_locations
    FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Authorities can view locations during emergencies" ON public.user_locations;
CREATE POLICY "Authorities can view locations during emergencies" ON public.user_locations
    FOR SELECT USING (
        -- Check authority role from JWT (no recursion)
        (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'authority', 'emergency_services')
        AND
        -- Check if target user has location sharing enabled (this is safe, different user)
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE id = user_locations.user_id AND location_sharing = true
        )
    );

-- Location update trigger
CREATE OR REPLACE FUNCTION update_user_location_geography()
RETURNS TRIGGER AS $$
BEGIN
    NEW.location := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_user_location ON public.user_locations;
CREATE TRIGGER set_user_location
    BEFORE INSERT ON public.user_locations
    FOR EACH ROW EXECUTE FUNCTION update_user_location_geography();

-- Clean up old locations (keep last 24 hours only)
CREATE OR REPLACE FUNCTION cleanup_old_locations()
RETURNS void AS $$
BEGIN
    DELETE FROM public.user_locations 
    WHERE created_at < NOW() - INTERVAL '24 hours';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- HELPER FUNCTIONS
-- ============================================================

-- Function to find markers within a radius
CREATE OR REPLACE FUNCTION find_markers_within_radius(
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION,
    radius_meters INTEGER
)
RETURNS SETOF public.markers AS $$
BEGIN
    RETURN QUERY
    SELECT m.*
    FROM public.markers m
    WHERE ST_DWithin(
        m.location,
        ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography,
        radius_meters
    )
    AND m.status IN ('active', 'verified');
END;
$$ LANGUAGE plpgsql STABLE;

-- Function to check if user is in affected area
CREATE OR REPLACE FUNCTION is_in_affected_area(
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION
)
RETURNS TABLE (
    area_id UUID,
    area_name TEXT,
    area_type TEXT,
    severity TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        aa.id,
        aa.name,
        aa.type,
        aa.severity
    FROM public.affected_areas aa
    WHERE aa.active = true
    AND ST_DWithin(
        ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography,
        ST_SetSRID(ST_MakePoint(aa.center_longitude, aa.center_latitude), 4326)::geography,
        aa.radius
    );
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================
-- ENABLE REALTIME
-- ============================================================
-- Add tables to realtime publication (only if not already added)
DO $$
DECLARE
    table_name TEXT;
BEGIN
    FOR table_name IN 
        SELECT unnest(ARRAY['markers', 'alerts', 'messages', 'affected_areas', 'user_reports'])
    LOOP
        -- Check if table is already in publication
        IF NOT EXISTS (
            SELECT 1 
            FROM pg_publication_tables 
            WHERE pubname = 'supabase_realtime' 
            AND schemaname = 'public' 
            AND tablename = table_name
        ) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', table_name);
        END IF;
    END LOOP;
END $$;

-- ============================================================
-- STORAGE BUCKETS (Run in Supabase Dashboard)
-- ============================================================
-- Create buckets for:
-- 1. 'avatars' - User profile pictures
-- 2. 'reports' - Images from user reports
-- 3. 'markers' - Images for markers

-- Example policies for 'reports' bucket:
-- INSERT: Authenticated users can upload
-- SELECT: Authenticated users can view
-- UPDATE/DELETE: Only owner or admin

COMMENT ON SCHEMA public IS 'SWARMNODE Crisis Response System Database Schema';

