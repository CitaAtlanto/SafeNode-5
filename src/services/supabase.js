/**
 * SWARMNODE Supabase Service
 * Handles all Supabase interactions: Auth, Database, Realtime, Storage
 * Works in DEMO MODE without real backend
 */

import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SUPABASE_URL, SUPABASE_ANON_KEY, STORAGE_KEYS, DEMO_MODE, IS_SUPABASE_CONFIGURED } from '../utils/constants';

// Check if we have real Supabase credentials
const isRealSupabase = IS_SUPABASE_CONFIGURED;

// Log status only in development
if (__DEV__) {
  console.log('[Supabase] Config:', {
    url: SUPABASE_URL ? '✓ Set' : '✗ Not set',
    key: SUPABASE_ANON_KEY ? '✓ Set' : '✗ Not set',
    demoMode: DEMO_MODE,
    configured: isRealSupabase,
  });
}

// Initialize Supabase client (will be null in demo mode)
let supabase = null;

if (isRealSupabase) {
  try {
    supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
    console.log('[Supabase] Client initialized successfully');
  } catch (e) {
    console.warn('[Supabase] Failed to initialize:', e.message);
  }
} else {
  console.log('[Supabase] Running in DEMO MODE - No backend connection');
}

// Export supabase (may be null in demo mode)
export { supabase };

// ==================== CHANNEL MANAGER ====================
// Manages realtime channels to prevent connection leaks

const activeChannels = new Map();

/**
 * Get or create a realtime channel (reuses existing)
 */
const getChannel = (channelName) => {
  if (!supabase) return null;
  
  if (activeChannels.has(channelName)) {
    return activeChannels.get(channelName);
  }
  
  const channel = supabase.channel(channelName);
  activeChannels.set(channelName, channel);
  return channel;
};

/**
 * Remove a channel and close connection
 */
const removeChannel = async (channelName) => {
  if (!supabase) return;
  
  const channel = activeChannels.get(channelName);
  if (channel) {
    await supabase.removeChannel(channel);
    activeChannels.delete(channelName);
    console.log(`[Supabase] Channel removed: ${channelName}`);
  }
};

/**
 * Remove all channels (cleanup)
 */
export const removeAllChannels = async () => {
  if (!supabase) return;
  
  for (const [name, channel] of activeChannels) {
    await supabase.removeChannel(channel);
    console.log(`[Supabase] Channel removed: ${name}`);
  }
  activeChannels.clear();
  console.log('[Supabase] All channels removed');
};

/**
 * Get active channel count (for debugging)
 */
export const getActiveChannelCount = () => {
  return activeChannels.size;
};

// ==================== AUTHENTICATION ====================

/**
 * Sign up a new user
 */
export const signUp = async (email, password, userData = {}) => {
  if (!supabase) {
    console.log('[Supabase] Demo mode - signup simulated');
    return { user: null, session: null };
  }
  
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: userData.fullName || '',
        phone: userData.phone || '',
        role: 'citizen', // Default role
        ...userData,
      },
      emailRedirectTo: undefined, // For mobile apps
    },
  });
  
  if (error) throw error;
  return data;
};

/**
 * Sign in an existing user
 */
export const signIn = async (email, password) => {
  if (!supabase) {
    console.log('[Supabase] Demo mode - signin simulated');
    throw new Error('Use Demo Login in demo mode');
  }
  
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  
  if (error) throw error;
  
  // Store user data locally
  if (data.user) {
    await AsyncStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(data.user));
  }
  
  return data;
};

/**
 * Sign in with OTP (Magic Link)
 * Sends a magic link to the user's email
 */
export const signInWithOTP = async (email) => {
  if (!supabase) {
    console.log('[Supabase] Demo mode - OTP signin not available');
    throw new Error('OTP login not available in demo mode');
  }
  
  const { data, error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
    },
  });
  
  if (error) throw error;
  return data;
};

/**
 * Verify OTP code
 */
export const verifyOTP = async (email, token, type = 'email') => {
  if (!supabase) {
    throw new Error('OTP verification not available in demo mode');
  }
  
  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token,
    type,
  });
  
  if (error) throw error;
  return data;
};

/**
 * Sign out the current user
 */
export const signOut = async () => {
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }
  
  // Clear local storage
  await AsyncStorage.removeItem(STORAGE_KEYS.USER_DATA);
  await AsyncStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
};

/**
 * Get current session
 */
export const getSession = async () => {
  if (!supabase) return null;
  
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  return session;
};

/**
 * Get current user
 */
export const getCurrentUser = async () => {
  if (!supabase) return null;
  
  try {
    // First try to get session to ensure we have valid auth
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      console.warn('[Supabase] Session error:', sessionError);
      return null;
    }
    
    if (!session) {
      console.warn('[Supabase] No active session');
      return null;
    }
    
    // If we have a session, get the user
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) {
      console.warn('[Supabase] Error getting user:', error);
      return null;
    }
    return user;
  } catch (error) {
    console.error('[Supabase] Error in getCurrentUser:', error);
    return null;
  }
};

/**
 * Check if user is admin/authority
 */
export const isUserAdmin = async () => {
  if (!supabase) return false;
  
  const user = await getCurrentUser();
  if (!user) return false;
  
  const role = user.user_metadata?.role;
  return role === 'admin' || role === 'authority';
};

/**
 * Send password reset email
 */
export const resetPassword = async (email) => {
  if (!supabase) {
    console.log('[Supabase] Demo mode - password reset simulated');
    throw new Error('Password reset not available in demo mode');
  }
  
  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    // For mobile apps, we don't need a redirect URL
    // The user will receive a token in the email
  });
  
  if (error) throw error;
  return data;
};

/**
 * Update user password (when user is logged in)
 */
export const updatePassword = async (newPassword) => {
  if (!supabase) {
    throw new Error('Password update not available in demo mode');
  }
  
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  });
  
  if (error) throw error;
  return data;
};

/**
 * Update user profile
 */
export const updateUserProfile = async (updates) => {
  if (!supabase) {
    throw new Error('Profile update not available in demo mode');
  }
  
  const { data, error } = await supabase.auth.updateUser({
    data: updates,
  });
  
  if (error) throw error;
  
  // Also update the profiles table
  const user = await getCurrentUser();
  if (user) {
    await supabase
      .from('profiles')
      .update({
        full_name: updates.full_name || updates.fullName,
        phone: updates.phone,
        avatar_url: updates.avatar_url,
        location_sharing: updates.location_sharing,
        notifications_enabled: updates.notifications_enabled,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);
  }
  
  return data;
};

/**
 * Resend email verification
 */
export const resendVerificationEmail = async (email) => {
  if (!supabase) {
    throw new Error('Email verification not available in demo mode');
  }
  
  const { data, error } = await supabase.auth.resend({
    type: 'signup',
    email,
  });
  
  if (error) throw error;
  return data;
};

/**
 * Get user profile from database
 */
export const getUserProfile = async (userId) => {
  if (!supabase) return null;
  
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  
  if (error) throw error;
  return data;
};

/**
 * Check if email is already registered
 */
export const checkEmailExists = async (email) => {
  if (!supabase) return false;
  
  // This is a workaround - try to sign in with OTP
  // If the user exists, it will work; if not, we get an error
  try {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
      },
    });
    return !error;
  } catch {
    return false;
  }
};

// ==================== MAP MARKERS ====================

/**
 * Fetch all active markers
 */
export const fetchMarkers = async () => {
  if (!supabase) {
    // Return demo data when in demo mode
    const { DEMO_MARKERS } = require('../utils/constants');
    return DEMO_MARKERS;
  }
  
  // Check if we have an active session
  const { data: { session } } = await supabase.auth.getSession();
  if (!session || !session.user) {
    console.warn('[Supabase] fetchMarkers: No active session, returning empty array');
    return [];
  }
  
  const { data, error } = await supabase
    .from('markers')
    .select('*')
    .in('status', ['active', 'verified'])
    .order('created_at', { ascending: false });
  
  if (error) {
    console.error('[Supabase] fetchMarkers: Error fetching markers:', error);
    throw error;
  }
  
  // Filter out markers with invalid coordinates
  const validMarkers = (data || []).filter(m => 
    m.latitude && 
    m.longitude && 
    typeof m.latitude === 'number' && 
    typeof m.longitude === 'number' &&
    !isNaN(m.latitude) && 
    !isNaN(m.longitude)
  );
  
  console.log('[Supabase] fetchMarkers: Fetched', validMarkers.length, 'valid markers out of', data?.length || 0);
  
  // Cache markers locally
  await AsyncStorage.setItem(STORAGE_KEYS.CACHED_MARKERS, JSON.stringify(validMarkers));
  
  return validMarkers;
};

/**
 * Fetch markers within radius (using PostGIS)
 */
export const fetchMarkersInRadius = async (latitude, longitude, radiusMeters = 5000) => {
  if (!supabase) {
    const { DEMO_MARKERS } = require('../utils/constants');
    return DEMO_MARKERS;
  }
  
  const { data, error } = await supabase
    .rpc('find_markers_within_radius', {
      lat: latitude,
      lng: longitude,
      radius_meters: radiusMeters,
    });
  
  if (error) throw error;
  return data;
};

/**
 * Create a new marker (admin only)
 */
export const createMarker = async (markerData) => {
  if (!supabase) {
    throw new Error('Supabase client not initialized');
  }
  
  // Check if we have an active session
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    console.error('[Supabase] createMarker: Session error:', sessionError);
    throw new Error(`Session error: ${sessionError.message}`);
  }
  
  if (!session || !session.user) {
    throw new Error('No active session. Please log in to create markers.');
  }
  
  // Get user ID from session
  const userId = session.user.id;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  
  if (!userId || !uuidRegex.test(userId)) {
    throw new Error(`Invalid user ID in session: ${userId}`);
  }
  
  console.log('[Supabase] createMarker: Creating marker with user ID:', userId);
  
  // Clean markerData - remove invalid created_by and any demo fields
  const { created_by, isDemo, synced, ...cleanMarkerData } = markerData;
  
  // Ensure latitude and longitude are numbers
  const sanitizedData = {
    ...cleanMarkerData,
    latitude: typeof cleanMarkerData.latitude === 'string' 
      ? parseFloat(cleanMarkerData.latitude) 
      : cleanMarkerData.latitude,
    longitude: typeof cleanMarkerData.longitude === 'string' 
      ? parseFloat(cleanMarkerData.longitude) 
      : cleanMarkerData.longitude,
    created_by: userId, // Always use the validated userId from session
  };
  
  // Validate required fields
  if (!sanitizedData.title || !sanitizedData.type) {
    throw new Error('Marker must have title and type');
  }
  
  if (typeof sanitizedData.latitude !== 'number' || typeof sanitizedData.longitude !== 'number') {
    throw new Error('Marker must have valid latitude and longitude');
  }
  
  const { data, error } = await supabase
    .from('markers')
    .insert([sanitizedData])
    .select();
  
  if (error) {
    console.error('[Supabase] Error creating marker:', error);
    throw new Error(`Failed to create marker: ${error.message} (Code: ${error.code})`);
  }
  
  if (!data || data.length === 0) {
    throw new Error('Marker created but no data returned');
  }
  
  const createdMarker = data[0];
  console.log('[Supabase] createMarker: Marker created successfully:', createdMarker.id, {
    latitude: createdMarker.latitude,
    longitude: createdMarker.longitude,
    status: createdMarker.status,
  });
  
  // Validate the returned marker has coordinates
  if (!createdMarker.latitude || !createdMarker.longitude) {
    console.error('[Supabase] createMarker: Created marker missing coordinates:', createdMarker);
    throw new Error('Marker created but missing coordinates in response');
  }
  
  return createdMarker;
};

/**
 * Update a marker (admin only)
 */
export const updateMarker = async (markerId, updates) => {
  // Check if demo marker (starts with 'demo_' or 'local_')
  if (markerId.startsWith('demo_') || markerId.startsWith('local_') || markerId.startsWith('fallback_')) {
    console.log('[Supabase] updateMarker: Updating demo marker');
    return { id: markerId, ...updates, updated_at: new Date().toISOString(), isDemo: true };
  }
  
  if (!supabase) {
    return { id: markerId, ...updates, updated_at: new Date().toISOString() };
  }
  
  // Check if we have an active session
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session || !session.user) {
    throw new Error('No active session. Please log in to update markers.');
  }
  
  console.log('[Supabase] updateMarker: Updating marker', markerId, 'with updates:', updates);
  
  // First, try to update
  const { data, error } = await supabase
    .from('markers')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', markerId)
    .select();
  
  if (error) {
    console.error('[Supabase] updateMarker: Error updating:', error);
    throw error;
  }
  
  // Check if any rows were updated
  if (!data || data.length === 0) {
    console.warn('[Supabase] updateMarker: No rows updated for marker', markerId);
    // Return the updates anyway so the UI can update
    return { id: markerId, ...updates, updated_at: new Date().toISOString() };
  }
  
  // Return the first (and should be only) updated row
  return data[0];
};

/**
 * Delete a marker (admin only)
 */
export const deleteMarker = async (markerId) => {
  // Check if demo marker (starts with 'demo_' or 'local_')
  if (markerId.startsWith('demo_') || markerId.startsWith('local_') || markerId.startsWith('fallback_')) {
    console.log('[Supabase] deleteMarker: Deleting demo marker');
    return { success: true, isDemo: true };
  }
  
  if (!supabase) {
    return { success: true };
  }
  
  // Check if we have an active session
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session || !session.user) {
    throw new Error('No active session. Please log in to delete markers.');
  }
  
  console.log('[Supabase] deleteMarker: Deleting marker', markerId);
  
  // First, try to delete directly
  const { error, data } = await supabase
    .from('markers')
    .delete()
    .eq('id', markerId)
    .select();
  
  if (error) {
    console.error('[Supabase] deleteMarker: Error deleting:', error);
    console.error('[Supabase] deleteMarker: Error code:', error.code, 'Message:', error.message);
    
    // If delete fails due to RLS or other issues, try to mark as disabled instead
    console.warn('[Supabase] deleteMarker: Delete failed, marking as disabled instead');
    const { error: updateError, data: updateData } = await supabase
      .from('markers')
      .update({ status: 'disabled', updated_at: new Date().toISOString() })
      .eq('id', markerId)
      .select();
    
    if (updateError) {
      console.error('[Supabase] deleteMarker: Error marking as disabled:', updateError);
      console.error('[Supabase] deleteMarker: Update error code:', updateError.code, 'Message:', updateError.message);
      throw updateError;
    }
    
    if (updateData && updateData.length > 0) {
      console.log('[Supabase] deleteMarker: Marker marked as disabled:', markerId);
      return { success: true, disabled: true, data: updateData[0] };
    } else {
      console.warn('[Supabase] deleteMarker: No rows updated when marking as disabled');
      return { success: true, disabled: false };
    }
  }
  
  if (data && data.length > 0) {
    console.log('[Supabase] deleteMarker: Marker deleted successfully', markerId);
    return { success: true, data, deleted: true };
  } else {
    // If no rows were deleted, try to mark as disabled instead
    console.warn('[Supabase] deleteMarker: No rows deleted, marking as disabled instead');
    const { error: updateError, data: updateData } = await supabase
      .from('markers')
      .update({ status: 'disabled', updated_at: new Date().toISOString() })
      .eq('id', markerId)
      .select();
    
    if (updateError) {
      console.error('[Supabase] deleteMarker: Error marking as disabled:', updateError);
      // Even if update fails, return success so UI can remove it locally
      return { success: true, disabled: false, error: updateError.message };
    }
    
    if (updateData && updateData.length > 0) {
      console.log('[Supabase] deleteMarker: Marker marked as disabled:', markerId);
      return { success: true, disabled: true, data: updateData[0] };
    } else {
      console.warn('[Supabase] deleteMarker: No rows updated when marking as disabled');
      return { success: true, disabled: false };
    }
  }
};

// ==================== ALERTS ====================

/**
 * Fetch all alerts
 */
export const fetchAlerts = async (limit = 50) => {
  if (!supabase) {
    // Return empty array in demo mode (alerts come from mesh/local)
    return [];
  }
  
  const { data, error } = await supabase
    .from('alerts')
    .select('*')
    .eq('active', true)
    .order('created_at', { ascending: false })
    .limit(limit);
  
  if (error) throw error;
  
  // Cache alerts locally
  await AsyncStorage.setItem(STORAGE_KEYS.CACHED_ALERTS, JSON.stringify(data));
  
  return data;
};

/**
 * Fetch alerts for a specific location
 */
export const fetchAlertsForLocation = async (latitude, longitude) => {
  if (!supabase) return [];
  
  const { data, error } = await supabase
    .from('alerts')
    .select('*')
    .eq('active', true)
    .order('severity', { ascending: true }) // critical first
    .order('created_at', { ascending: false });
  
  if (error) throw error;
  
  // Filter by radius (client-side for now)
  return data.filter(alert => {
    if (!alert.latitude || !alert.longitude || !alert.radius) return true;
    const distance = getDistanceFromLatLonInMeters(
      latitude, longitude,
      alert.latitude, alert.longitude
    );
    return distance <= alert.radius;
  });
};

// Helper function for distance calculation
const getDistanceFromLatLonInMeters = (lat1, lon1, lat2, lon2) => {
  const R = 6371000; // Radius of the earth in meters
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const deg2rad = (deg) => deg * (Math.PI / 180);

/**
 * Create a new alert (admin only)
 */
export const createAlert = async (alertData) => {
  if (!supabase) {
    throw new Error('Supabase client not initialized');
  }
  
  // Check if we have an active session
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    console.error('[Supabase] createAlert: Session error:', sessionError);
    throw new Error(`Session error: ${sessionError.message}`);
  }
  
  if (!session || !session.user) {
    throw new Error('No active session. Please log in to create alerts.');
  }
  
  // Get user ID from session
  const userId = session.user.id;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  
  if (!userId || !uuidRegex.test(userId)) {
    throw new Error(`Invalid user ID in session: ${userId}`);
  }
  
  // Remove fields that don't exist in database schema, but keep broadcastToMesh as broadcast_to_mesh
  const { broadcastToMesh, created_by, created_at, ...cleanAlertData } = alertData;
  
  const alert = {
    ...cleanAlertData,
    broadcast_to_mesh: broadcastToMesh || false, // Map broadcastToMesh to broadcast_to_mesh
    created_by: userId,
    created_at: new Date().toISOString(),
  };
  
  console.log('[Supabase] createAlert: Creating alert with user ID:', userId);
  
  const { data, error } = await supabase
    .from('alerts')
    .insert([alert])
    .select()
    .single();
  
  if (error) {
    console.error('[Supabase] Error creating alert:', error);
    throw error;
  }
  return data;
};

/**
 * Deactivate an alert
 */
export const deactivateAlert = async (alertId) => {
  if (!supabase) return;
  
  const { error } = await supabase
    .from('alerts')
    .update({ active: false, updated_at: new Date().toISOString() })
    .eq('id', alertId);
  
  if (error) throw error;
};

/**
 * Subscribe to real-time alerts
 */
export const subscribeToAlerts = (callback) => {
  if (!supabase) return { unsubscribe: () => {} };
  
  const channelName = 'alerts-channel';
  
  // Remove existing channel if any to prevent duplicates
  if (activeChannels.has(channelName)) {
    removeChannel(channelName);
  }
  
  const channel = getChannel(channelName);
  if (!channel) return { unsubscribe: () => {} };
  
  channel
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'alerts' },
      (payload) => {
        callback(payload);
      }
    )
    .subscribe((status) => {
      console.log(`[Supabase] Alerts channel status: ${status}`);
    });
  
  // Return object with proper cleanup
  return {
    unsubscribe: async () => {
      await removeChannel(channelName);
    }
  };
};

// ==================== MESSAGES ====================

/**
 * Fetch messages for a conversation
 */
export const fetchMessages = async (conversationId) => {
  if (!supabase) return [];
  
  const { data, error } = await supabase
    .from('messages')
    .select(`
      *,
      sender:profiles!sender_id(id, full_name, role, avatar_url)
    `)
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });
  
  if (error) throw error;
  return data;
};

/**
 * Send a message
 */
export const sendMessage = async (messageData) => {
  const user = await getCurrentUser();
  
  const message = {
    ...messageData,
    sender_id: user?.id,
    created_at: new Date().toISOString(),
  };
  
  if (!supabase) {
    return { ...message, id: 'msg_' + Date.now() };
  }
  
  const { data, error } = await supabase
    .from('messages')
    .insert([message])
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

/**
 * Mark messages as read
 */
export const markMessagesAsRead = async (conversationId) => {
  if (!supabase) return;
  
  const user = await getCurrentUser();
  
  const { error } = await supabase
    .from('messages')
    .update({ read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .neq('sender_id', user?.id)
    .is('read_at', null);
  
  if (error) throw error;
};

/**
 * Subscribe to real-time messages
 */
export const subscribeToMessages = (conversationId, callback) => {
  if (!supabase) return { unsubscribe: () => {} };
  
  const channelName = `messages-${conversationId}`;
  
  // Remove existing channel if any to prevent duplicates
  if (activeChannels.has(channelName)) {
    removeChannel(channelName);
  }
  
  const channel = getChannel(channelName);
  if (!channel) return { unsubscribe: () => {} };
  
  channel
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => {
        callback(payload.new);
      }
    )
    .subscribe((status) => {
      console.log(`[Supabase] Messages channel (${conversationId}) status: ${status}`);
    });
  
  // Return object with proper cleanup
  return {
    unsubscribe: async () => {
      await removeChannel(channelName);
    }
  };
};

/**
 * Fetch user conversations
 */
export const fetchConversations = async () => {
  if (!supabase) return [];
  
  const user = await getCurrentUser();
  if (!user) return [];
  
  const { data, error } = await supabase
    .from('conversations')
    .select(`
      *,
      user:profiles!user_id(id, full_name, avatar_url),
      authority:profiles!authority_id(id, full_name, avatar_url)
    `)
    .or(`user_id.eq.${user.id},authority_id.eq.${user.id}`)
    .order('last_message_at', { ascending: false });
  
  if (error) throw error;
  return data;
};

/**
 * Get or create a conversation for a user
 * Returns existing conversation or creates a new one
 */
export const getOrCreateUserConversation = async (userId) => {
  // Check if userId is a valid UUID (not a demo user ID)
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(userId)) {
    console.log('[Supabase] getOrCreateUserConversation: Invalid UUID, returning demo conversation');
    return { id: 'conv_' + Date.now() };
  }
  
  if (!supabase) {
    return { id: 'conv_' + Date.now() };
  }
  
  // Try to find existing open conversation for this user
  const { data: existing, error: fetchError } = await supabase
    .from('conversations')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'open')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();
  
  // If found, return it
  if (existing && !fetchError) {
    return existing;
  }
  
  // Otherwise, create a new one
  const { data: newConv, error: createError } = await supabase
    .from('conversations')
    .insert([{
      user_id: userId,
      subject: 'General Inquiry',
      status: 'open',
    }])
    .select()
    .single();
  
  if (createError) throw createError;
  return newConv;
};

/**
 * Create a new conversation
 */
export const createConversation = async (subject, relatedMarkerId = null, relatedAlertId = null) => {
  if (!supabase) {
    return { id: 'conv_' + Date.now() };
  }
  
  const user = await getCurrentUser();
  
  const { data, error } = await supabase
    .from('conversations')
    .insert([{
      user_id: user?.id,
      subject,
      related_marker_id: relatedMarkerId,
      related_alert_id: relatedAlertId,
    }])
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

// ==================== AFFECTED AREAS ====================

/**
 * Fetch affected areas
 */
export const fetchAffectedAreas = async () => {
  if (!supabase) return [];
  
  const { data, error } = await supabase
    .from('affected_areas')
    .select('*')
    .eq('active', true)
    .order('created_at', { ascending: false });
  
  if (error) throw error;
  
  // Map database fields to app format and extract radius from metadata
  return data.map(area => ({
    ...area,
    latitude: area.center_latitude,
    longitude: area.center_longitude,
    epicenterRadius: area.metadata?.epicenterRadius || 500,
    innerRadius: area.metadata?.innerRadius || 1000,
    middleRadius: area.metadata?.middleRadius || 2000,
    outerRadius: area.metadata?.outerRadius || 5000,
  }));
};

/**
 * Check if user is in affected area
 */
export const checkIfInAffectedArea = async (latitude, longitude) => {
  if (!supabase) return [];
  
  const { data, error } = await supabase
    .rpc('is_in_affected_area', {
      lat: latitude,
      lng: longitude,
    });
  
  if (error) throw error;
  return data;
};

/**
 * Create affected area (admin only)
 */
export const createAffectedArea = async (areaData) => {
  if (!supabase) {
    return { ...areaData, id: 'area_' + Date.now() };
  }
  
  // Check if we have an active session
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session || !session.user) {
    throw new Error('No active session. Please log in to create affected areas.');
  }
  
  const userId = session.user.id;
  
  // Extract radius fields and store them in metadata
  const { 
    epicenterRadius, 
    innerRadius, 
    middleRadius, 
    outerRadius,
    latitude,
    longitude,
    ...restData 
  } = areaData;
  
  // Use the largest radius as the main radius for the database
  const mainRadius = Math.max(
    epicenterRadius || 500,
    innerRadius || 1000,
    middleRadius || 2000,
    outerRadius || 5000
  );
  
  // Store all radius values in metadata JSONB field
  const metadata = {
    epicenterRadius: epicenterRadius || 500,
    innerRadius: innerRadius || 1000,
    middleRadius: middleRadius || 2000,
    outerRadius: outerRadius || 5000,
  };
  
  // Map to database schema
  const dbData = {
    name: restData.name || restData.title || 'Affected Area',
    description: restData.description || '',
    type: restData.type || 'danger',
    severity: restData.severity || 'critical',
    center_latitude: latitude || restData.center_latitude || restData.latitude,
    center_longitude: longitude || restData.center_longitude || restData.longitude,
    radius: mainRadius,
    active: restData.active !== false,
    metadata: metadata, // Store all radius values in metadata
  };
  
  const { data, error } = await supabase
    .from('affected_areas')
    .insert([dbData])
    .select()
    .single();
  
  if (error) {
    console.error('[Supabase] Error creating affected area:', error);
    throw error;
  }
  
  // Return data with all radius fields for compatibility
  return {
    ...data,
    latitude: data.center_latitude,
    longitude: data.center_longitude,
    epicenterRadius: metadata.epicenterRadius,
    innerRadius: metadata.innerRadius,
    middleRadius: metadata.middleRadius,
    outerRadius: metadata.outerRadius,
  };
};

/**
 * Subscribe to real-time marker updates
 */
export const subscribeToMarkers = (callback) => {
  if (!supabase) return { unsubscribe: () => {} };
  
  const channelName = 'markers-channel';
  
  // Remove existing channel if any to prevent duplicates
  if (activeChannels.has(channelName)) {
    removeChannel(channelName);
  }
  
  const channel = getChannel(channelName);
  if (!channel) return { unsubscribe: () => {} };
  
  channel
    .on(
      'postgres_changes',
      { 
        event: '*', 
        schema: 'public', 
        table: 'markers'
        // No filter - we need to receive all events (INSERT, UPDATE, DELETE)
        // to properly sync markers across devices
      },
      (payload) => {
        console.log('[Supabase] Real-time marker event received:', {
          eventType: payload.eventType,
          id: payload.new?.id || payload.old?.id,
          status: payload.new?.status || payload.old?.status,
        });
        callback(payload);
      }
    )
    .subscribe((status) => {
      console.log(`[Supabase] Markers channel status: ${status}`);
      if (status === 'SUBSCRIBED') {
        console.log('[Supabase] Successfully subscribed to markers real-time updates');
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.warn('[Supabase] Markers channel error:', status);
      }
    });
  
  // Return object with proper cleanup
  return {
    unsubscribe: async () => {
      await removeChannel(channelName);
    }
  };
};

// ==================== STORAGE ====================

/**
 * Upload file to Supabase Storage
 */
export const uploadFile = async (bucket, path, file, options = {}) => {
  if (!supabase) {
    return { path: path };
  }
  
  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      ...options,
    });
  
  if (error) throw error;
  return data;
};

/**
 * Get public URL for a file
 */
export const getFileUrl = (bucket, path) => {
  if (!supabase) {
    return null;
  }
  
  const { data } = supabase.storage
    .from(bucket)
    .getPublicUrl(path);
  
  return data.publicUrl;
};

/**
 * Delete a file from storage
 */
export const deleteFile = async (bucket, path) => {
  if (!supabase) return;
  
  const { error } = await supabase.storage
    .from(bucket)
    .remove([path]);
  
  if (error) throw error;
};

/**
 * Upload avatar image
 */
export const uploadAvatar = async (userId, file) => {
  const path = `${userId}/avatar-${Date.now()}`;
  const data = await uploadFile('avatars', path, file, {
    contentType: 'image/jpeg',
    upsert: true,
  });
  return getFileUrl('avatars', data.path);
};

// ==================== USER REPORTS ====================

/**
 * Submit a user report (problem localization)
 */
export const submitUserReport = async (reportData) => {
  console.log('[Supabase] submitUserReport called with:', reportData);
  
  if (!supabase) {
    console.log('[Supabase] No supabase client, returning demo report');
    return { ...reportData, id: 'report_' + Date.now(), created_at: new Date().toISOString(), status: 'pending' };
  }
  
  const user = await getCurrentUser();
  console.log('[Supabase] Current user:', user?.id);
  
  // Remove reporterId if present (we use user_id instead)
  const { reporterId, ...cleanReportData } = reportData;
  
  // Check if user ID is a valid UUID
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  let userId = user?.id || reporterId;
  
  if (!userId || !uuidRegex.test(userId)) {
    console.warn('[Supabase] submitUserReport: Invalid user ID, returning demo report');
    return { ...reportData, id: 'report_' + Date.now(), created_at: new Date().toISOString(), status: 'pending', isDemo: true };
  }
  
  const report = {
    ...cleanReportData,
    user_id: userId,
    created_at: new Date().toISOString(),
    status: 'pending',
  };
  
  console.log('[Supabase] Inserting report:', report);
  
  const { data, error } = await supabase
    .from('user_reports')
    .insert([report])
    .select()
    .single();
  
  if (error) {
    console.error('[Supabase] Error inserting report:', error);
    throw error;
  }
  
  console.log('[Supabase] Report inserted successfully:', data);
  return data;
};

/**
 * Fetch user reports
 */
export const fetchUserReports = async (onlyMine = false) => {
  if (!supabase) {
    console.log('[Supabase] fetchUserReports: No supabase client');
    return [];
  }
  
  let query = supabase
    .from('user_reports')
    .select(`
      *,
      user:profiles!user_id(id, full_name),
      verifier:profiles!verified_by(id, full_name)
    `)
    .order('created_at', { ascending: false });
  
  if (onlyMine) {
    const user = await getCurrentUser();
    query = query.eq('user_id', user?.id);
  }
  
  const { data, error } = await query;
  
  if (error) {
    console.error('[Supabase] Error fetching user reports:', error);
    throw error;
  }
  
  console.log('[Supabase] Fetched user reports:', data?.length || 0);
  return data || [];
};

/**
 * Update report status (admin only)
 */
export const updateReportStatus = async (reportId, status, notes = '') => {
  if (!supabase) return;
  
  const user = await getCurrentUser();
  
  const updates = {
    status,
    notes,
    updated_at: new Date().toISOString(),
  };
  
  if (status === 'verified' || status === 'rejected') {
    updates.verified_by = user?.id;
  }
  
  if (status === 'resolved') {
    updates.resolved_at = new Date().toISOString();
  }
  
  const { data, error } = await supabase
    .from('user_reports')
    .update(updates)
    .eq('id', reportId)
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

// ==================== GEOFENCES ====================

/**
 * Fetch geofences
 */
export const fetchGeofences = async () => {
  if (!supabase) return [];
  
  const { data, error } = await supabase
    .from('geofences')
    .select('*')
    .eq('active', true);
  
  if (error) throw error;
  return data;
};

// ==================== USER LOCATION ====================

/**
 * Update user location (for emergency tracking)
 */
export const updateUserLocation = async (latitude, longitude, metadata = {}) => {
  if (!supabase) return;
  
  const user = await getCurrentUser();
  if (!user) return;
  
  const { error } = await supabase
    .from('user_locations')
    .insert([{
      user_id: user.id,
      latitude,
      longitude,
      accuracy: metadata.accuracy,
      battery_level: metadata.batteryLevel,
      network_status: metadata.networkStatus,
    }]);
  
  if (error) throw error;
};

// ==================== UTILITY FUNCTIONS ====================

/**
 * Get cached data if offline
 */
export const getCachedData = async (key) => {
  try {
    const cached = await AsyncStorage.getItem(key);
    return cached ? JSON.parse(cached) : null;
  } catch {
    return null;
  }
};

/**
 * Check Supabase connection status
 */
export const checkConnection = async () => {
  if (!supabase) return false;
  
  try {
    const { error } = await supabase.from('markers').select('id').limit(1);
    return !error;
  } catch {
    return false;
  }
};

export default {
  supabase,
  // Auth
  signUp,
  signIn,
  signInWithOTP,
  verifyOTP,
  signOut,
  getSession,
  getCurrentUser,
  isUserAdmin,
  resetPassword,
  updatePassword,
  updateUserProfile,
  resendVerificationEmail,
  getUserProfile,
  checkEmailExists,
  // Markers
  fetchMarkers,
  fetchMarkersInRadius,
  createMarker,
  updateMarker,
  deleteMarker,
  // Alerts
  fetchAlerts,
  fetchAlertsForLocation,
  createAlert,
  deactivateAlert,
  subscribeToAlerts,
  // Messages
  fetchMessages,
  sendMessage,
  markMessagesAsRead,
  subscribeToMessages,
  fetchConversations,
  getOrCreateUserConversation,
  createConversation,
  // Affected Areas
  fetchAffectedAreas,
  checkIfInAffectedArea,
  createAffectedArea,
  subscribeToMarkers,
  // Storage
  uploadFile,
  getFileUrl,
  deleteFile,
  uploadAvatar,
  // User Reports
  submitUserReport,
  fetchUserReports,
  updateReportStatus,
  // Geofences
  fetchGeofences,
  // Location
  updateUserLocation,
  // Utility
  getCachedData,
  checkConnection,
  // Channel management
  removeAllChannels,
  getActiveChannelCount,
};
