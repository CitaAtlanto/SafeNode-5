/**
 * SWARMNODE Constants
 * Application-wide constants and configuration
 */

import { ENV, isDemoMode, isSupabaseConfigured } from '../config/env';

// App Info
export const APP_NAME = 'SafeNode 5';
export const APP_VERSION = '1.0.0';
export const APP_TAGLINE = 'Crisis Response System';

// Supabase Configuration - Now using environment variables
export const SUPABASE_URL = ENV.SUPABASE_URL;
export const SUPABASE_ANON_KEY = ENV.SUPABASE_ANON_KEY;

// Check if Supabase is configured
// Note: If Supabase client is initialized (even without .env), it means credentials are set elsewhere
// We'll check this dynamically in MapDataContext to avoid circular dependencies
export const IS_SUPABASE_CONFIGURED = isSupabaseConfigured();
export const DEMO_MODE = isDemoMode();

// Bridgefy Configuration (Replace with your API key)
export const BRIDGEFY_API_KEY = '7120a87a-e602-4659-b6e3-63ebcea0d126';

// Map Configuration
export const MAP_CONFIG = {
  initialRegion: {
    latitude: 44.4268,  // Bucharest, Romania (default)
    longitude: 26.1025,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  },
  zoomLevels: {
    city: 0.1,
    district: 0.05,
    neighborhood: 0.02,
    street: 0.005,
  },
  tileProvider: 'openstreetmap',
  offlineTileRadius: 5, // km radius for offline tiles
};

// Marker Types
export const MARKER_TYPES = {
  MEDICAL: 'medical',
  SHELTER: 'shelter',
  HAZARD: 'hazard',
  WARNING: 'warning',
  FOOD: 'food',
  WATER: 'water',
  POWER: 'power',
  COMMUNICATION: 'communication',
  EVACUATION: 'evacuation',
  AUTHORITY: 'authority',
  USER_REPORT: 'user_report',
};

// Marker Status
export const MARKER_STATUS = {
  ACTIVE: 'active',
  DISABLED: 'disabled',
  PENDING: 'pending',
  VERIFIED: 'verified',
};

// Alert Severity Levels
export const ALERT_SEVERITY = {
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
  INFO: 'info',
};

// Alert Types
export const ALERT_TYPES = {
  EARTHQUAKE: 'earthquake',
  FLOOD: 'flood',
  FIRE: 'fire',
  STORM: 'storm',
  CHEMICAL: 'chemical',
  NUCLEAR: 'nuclear',
  TERRORIST: 'terrorist',
  EVACUATION: 'evacuation',
  SHELTER: 'shelter',
  ALL_CLEAR: 'all_clear',
  GENERAL: 'general',
};

// Network Status
export const NETWORK_STATUS = {
  ONLINE: 'online',
  OFFLINE: 'offline',
  MESH: 'mesh',
  CONNECTING: 'connecting',
};

// Mesh Network Configuration
export const MESH_CONFIG = {
  maxHops: 10,
  messageTimeout: 300000, // 5 minutes
  scanInterval: 5000, // 5 seconds
  broadcastInterval: 10000, // 10 seconds
  maxMessageSize: 65536, // 64KB
  p2pRange: 100, // meters (approximate BT/WiFi Direct range)
};

// Geofence Configuration
export const GEOFENCE_CONFIG = {
  defaultRadius: 1000, // meters
  alertDelay: 5000, // ms before triggering alert
  updateInterval: 10000, // ms between location checks
};

// Storage Keys
export const STORAGE_KEYS = {
  USER_DATA: '@swarmnode_user',
  AUTH_TOKEN: '@swarmnode_auth',
  LAST_LOCATION: '@swarmnode_location',
  CACHED_MAP: '@swarmnode_map_cache',
  CACHED_MARKERS: '@swarmnode_markers',
  CACHED_ALERTS: '@swarmnode_alerts',
  OFFLINE_MESSAGES: '@swarmnode_offline_msgs',
  MESH_PEER_ID: '@swarmnode_mesh_id',
  SETTINGS: '@swarmnode_settings',
  TILE_CACHE: '@swarmnode_tiles',
};

// User Roles
export const USER_ROLES = {
  CITIZEN: 'citizen',
  AUTHORITY: 'authority',
  ADMIN: 'admin',
  EMERGENCY_SERVICES: 'emergency_services',
};

// Message Types
export const MESSAGE_TYPES = {
  DIRECT: 'direct',
  BROADCAST: 'broadcast',
  ALERT: 'alert',
  LOCATION_UPDATE: 'location_update',
  MARKER_UPDATE: 'marker_update',
  STATUS_UPDATE: 'status_update',
};

// Affected Area Circle Configurations
export const ZONE_CIRCLES = {
  epicenter: {
    radius: 500, // meters
    fillColor: 'rgba(255, 0, 0, 0.4)',
    strokeColor: '#FF0000',
    strokeWidth: 3,
  },
  innerZone: {
    radius: 1500,
    fillColor: 'rgba(255, 165, 0, 0.3)',
    strokeColor: '#FFA500',
    strokeWidth: 2,
  },
  middleZone: {
    radius: 3000,
    fillColor: 'rgba(255, 255, 0, 0.25)',
    strokeColor: '#FFFF00',
    strokeWidth: 2,
  },
  outerZone: {
    radius: 5000,
    fillColor: 'rgba(255, 255, 0, 0.15)',
    strokeColor: '#FFFF00',
    strokeWidth: 1,
  },
};

// Demo Data for Testing
export const DEMO_MARKERS = [
  {
    id: 'demo_1',
    type: MARKER_TYPES.MEDICAL,
    title: 'Emergency Medical Center',
    description: 'Full emergency services available',
    latitude: 44.4268,
    longitude: 26.1025,
    status: MARKER_STATUS.ACTIVE,
  },
  {
    id: 'demo_2',
    type: MARKER_TYPES.SHELTER,
    title: 'Public Shelter #1',
    description: 'Capacity: 500 people',
    latitude: 44.4300,
    longitude: 26.1100,
    status: MARKER_STATUS.ACTIVE,
  },
  {
    id: 'demo_3',
    type: MARKER_TYPES.HAZARD,
    title: 'Flooded Area',
    description: 'Avoid this zone',
    latitude: 44.4200,
    longitude: 26.0950,
    status: MARKER_STATUS.ACTIVE,
  },
  {
    id: 'demo_4',
    type: MARKER_TYPES.FOOD,
    title: 'Food Distribution Point',
    description: 'Open 8:00 - 20:00',
    latitude: 44.4350,
    longitude: 26.1000,
    status: MARKER_STATUS.ACTIVE,
  },
  {
    id: 'demo_5',
    type: MARKER_TYPES.SHELTER,
    title: 'Shelter #2 (Closed)',
    description: 'Temporarily unavailable',
    latitude: 44.4280,
    longitude: 26.1200,
    status: MARKER_STATUS.DISABLED,
  },
];

// Animation Durations (ms)
export const ANIMATION_DURATIONS = {
  fast: 200,
  normal: 300,
  slow: 500,
  pulse: 1000,
  fadeIn: 400,
  slideIn: 350,
};

export default {
  APP_NAME,
  APP_VERSION,
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  BRIDGEFY_API_KEY,
  MAP_CONFIG,
  MARKER_TYPES,
  MARKER_STATUS,
  ALERT_SEVERITY,
  ALERT_TYPES,
  NETWORK_STATUS,
  MESH_CONFIG,
  GEOFENCE_CONFIG,
  STORAGE_KEYS,
  USER_ROLES,
  MESSAGE_TYPES,
  ZONE_CIRCLES,
  DEMO_MARKERS,
  ANIMATION_DURATIONS,
};

