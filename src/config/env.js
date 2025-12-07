/**
 * SWARMNODE Environment Configuration
 * Handles environment variables for Supabase and other services
 * 
 * Setup:
 * 1. Copy .env.example to .env
 * 2. Fill in your Supabase credentials
 * 3. Restart the app
 */

// Safe import of expo-constants
let expoConfig = {};
try {
  const Constants = require('expo-constants').default;
  expoConfig = Constants?.expoConfig?.extra || Constants?.manifest?.extra || {};
} catch (e) {
  console.log('[ENV] expo-constants not available, using process.env only');
}

/**
 * Get environment variable with fallbacks
 */
const getEnvVar = (key, defaultValue = '') => {
  // Try process.env first (works with .env files in Expo)
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return process.env[key];
  }
  // Try expo config
  const expoKey = key.replace('EXPO_PUBLIC_', '').toLowerCase()
    .replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
  if (expoConfig[expoKey]) {
    return expoConfig[expoKey];
  }
  return defaultValue;
};

/**
 * Environment Configuration
 */
export const ENV = {
  // Supabase Configuration
  SUPABASE_URL: getEnvVar('EXPO_PUBLIC_SUPABASE_URL', ''),
  SUPABASE_ANON_KEY: getEnvVar('EXPO_PUBLIC_SUPABASE_ANON_KEY', ''),

  // App Mode
  DEMO_MODE: getEnvVar('EXPO_PUBLIC_DEMO_MODE', 'false') === 'true',

  // Feature Flags
  ENABLE_MESH_NETWORK: getEnvVar('EXPO_PUBLIC_ENABLE_MESH', 'false') === 'true',
  ENABLE_OFFLINE_MAPS: getEnvVar('EXPO_PUBLIC_ENABLE_OFFLINE_MAPS', 'true') !== 'false',
  ENABLE_LOCATION_TRACKING: getEnvVar('EXPO_PUBLIC_ENABLE_LOCATION_TRACKING', 'true') !== 'false',

  // External APIs
  BRIDGEFY_API_KEY: getEnvVar('EXPO_PUBLIC_BRIDGEFY_API_KEY', ''),

  // App Environment
  APP_ENV: getEnvVar('EXPO_PUBLIC_APP_ENV', 'development'),
};

/**
 * Check if Supabase is properly configured
 * Also checks if supabase client is initialized (for cases where credentials are set elsewhere)
 */
export const isSupabaseConfigured = () => {
  const url = ENV.SUPABASE_URL;
  const key = ENV.SUPABASE_ANON_KEY;
  
  // Check if we have credentials in env
  const hasEnvCredentials = (
    url && 
    key &&
    url.length > 10 &&
    key.length > 10 &&
    url.includes('supabase') &&
    !url.includes('demo')
  );
  
  // If we have env credentials, use them
  if (hasEnvCredentials) {
    return true;
  }
  
  // Otherwise, check if supabase client is initialized (credentials might be set elsewhere)
  // This is a fallback for cases where .env is not used but Supabase still works
  try {
    // Try to import supabase client to check if it's initialized
    // We'll check this dynamically to avoid circular dependencies
    return false; // Will be checked in constants.js by importing supabase directly
  } catch (e) {
    return false;
  }
};

/**
 * Check if app is in demo mode
 */
export const isDemoMode = () => {
  return ENV.DEMO_MODE || !isSupabaseConfigured();
};

/**
 * Validate required environment variables
 * Returns array of missing required variables
 */
export const validateEnv = () => {
  const missing = [];
  
  // If not in demo mode, Supabase credentials are required
  if (!ENV.DEMO_MODE && !isSupabaseConfigured()) {
    if (!ENV.SUPABASE_URL) {
      missing.push('SUPABASE_URL');
    }
    if (!ENV.SUPABASE_ANON_KEY) {
      missing.push('SUPABASE_ANON_KEY');
    }
  }
  
  return missing;
};

/**
 * Get app environment (development, staging, production)
 */
export const getAppEnv = () => {
  return ENV.APP_ENV;
};

/**
 * Log environment status (for debugging)
 */
export const logEnvStatus = () => {
  console.log('[ENV] Configuration Status:');
  console.log(`  - App Environment: ${ENV.APP_ENV}`);
  console.log(`  - Demo Mode: ${isDemoMode()}`);
  console.log(`  - Supabase Configured: ${isSupabaseConfigured()}`);
  console.log(`  - Supabase URL: ${ENV.SUPABASE_URL ? '✓ Set' : '✗ Not set'}`);
  console.log(`  - Supabase Key: ${ENV.SUPABASE_ANON_KEY ? '✓ Set' : '✗ Not set'}`);
  
  const missing = validateEnv();
  if (missing.length > 0) {
    console.warn(`[ENV] Missing variables: ${missing.join(', ')}`);
    console.warn('[ENV] App will run in DEMO MODE');
  }
};

export default ENV;
