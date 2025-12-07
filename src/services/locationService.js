/**
 * SWARMNODE Location Service
 * Handles GPS tracking, location caching, and geofencing
 */

import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS, GEOFENCE_CONFIG } from '../utils/constants';
import { calculateDistance, isWithinRadius, checkGeofences } from '../utils/helpers';

let locationSubscription = null;
let currentLocation = null;
let locationListeners = [];
let geofences = [];
let activeGeofenceAlerts = new Set();

/**
 * Initialize location services and request permissions
 */
export const initializeLocationService = async () => {
  try {
    // Request foreground permission
    const { status: foregroundStatus } = await Location.requestForegroundPermissionsAsync();
    if (foregroundStatus !== 'granted') {
      throw new Error('Foreground location permission denied');
    }

    // Try to get background permission for geofencing
    try {
      const { status: backgroundStatus } = await Location.requestBackgroundPermissionsAsync();
      if (backgroundStatus !== 'granted') {
        console.warn('[Location] Background permission not granted - geofencing limited');
      }
    } catch (e) {
      console.warn('[Location] Background permission not available');
    }

    // Load cached location
    const cachedLocation = await getCachedLocation();
    if (cachedLocation) {
      currentLocation = cachedLocation;
      notifyListeners(cachedLocation, true);
    }

    // Get initial position
    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    
    currentLocation = {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      accuracy: location.coords.accuracy,
      altitude: location.coords.altitude,
      heading: location.coords.heading,
      speed: location.coords.speed,
      timestamp: location.timestamp,
    };

    await cacheLocation(currentLocation);
    notifyListeners(currentLocation, false);

    return { success: true, location: currentLocation };
  } catch (error) {
    console.error('[Location] Initialization error:', error);
    return { success: false, error };
  }
};

/**
 * Start continuous location tracking
 */
export const startLocationTracking = async (options = {}) => {
  try {
    if (locationSubscription) {
      console.log('[Location] Already tracking');
      return { success: true };
    }

    const { accuracy = Location.Accuracy.High, distanceInterval = 10 } = options;

    locationSubscription = await Location.watchPositionAsync(
      {
        accuracy,
        distanceInterval, // meters
        timeInterval: GEOFENCE_CONFIG.updateInterval,
      },
      (location) => {
        const newLocation = {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          accuracy: location.coords.accuracy,
          altitude: location.coords.altitude,
          heading: location.coords.heading,
          speed: location.coords.speed,
          timestamp: location.timestamp,
        };

        currentLocation = newLocation;
        cacheLocation(newLocation);
        notifyListeners(newLocation, false);
        checkGeofenceStatus(newLocation);
      }
    );

    return { success: true };
  } catch (error) {
    console.error('[Location] Tracking error:', error);
    return { success: false, error };
  }
};

/**
 * Stop location tracking
 */
export const stopLocationTracking = () => {
  if (locationSubscription) {
    locationSubscription.remove();
    locationSubscription = null;
  }
};

/**
 * Get current location
 */
export const getCurrentLocation = async (forceRefresh = false) => {
  if (!forceRefresh && currentLocation) {
    return currentLocation;
  }

  try {
    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    currentLocation = {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      accuracy: location.coords.accuracy,
      altitude: location.coords.altitude,
      heading: location.coords.heading,
      speed: location.coords.speed,
      timestamp: location.timestamp,
    };

    await cacheLocation(currentLocation);
    return currentLocation;
  } catch (error) {
    console.error('[Location] Get current location error:', error);
    // Return cached if available
    return currentLocation || await getCachedLocation();
  }
};

/**
 * Cache location to AsyncStorage
 */
const cacheLocation = async (location) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.LAST_LOCATION, JSON.stringify(location));
  } catch (error) {
    console.error('[Location] Cache error:', error);
  }
};

/**
 * Get cached location from AsyncStorage
 */
export const getCachedLocation = async () => {
  try {
    const cached = await AsyncStorage.getItem(STORAGE_KEYS.LAST_LOCATION);
    if (cached) {
      return JSON.parse(cached);
    }
    return null;
  } catch (error) {
    console.error('[Location] Get cache error:', error);
    return null;
  }
};

/**
 * Add location listener
 */
export const addLocationListener = (callback) => {
  locationListeners.push(callback);
  // Immediately call with current location if available
  if (currentLocation) {
    callback(currentLocation, false);
  }
  return () => {
    locationListeners = locationListeners.filter(l => l !== callback);
  };
};

/**
 * Notify all listeners
 */
const notifyListeners = (location, isCached) => {
  locationListeners.forEach(listener => {
    try {
      listener(location, isCached);
    } catch (error) {
      console.error('[Location] Listener error:', error);
    }
  });
};

/**
 * Set geofences to monitor
 */
export const setGeofences = (newGeofences) => {
  geofences = newGeofences;
  activeGeofenceAlerts.clear();
  
  // Check current position against new geofences
  if (currentLocation) {
    checkGeofenceStatus(currentLocation);
  }
};

/**
 * Add a single geofence
 */
export const addGeofence = (geofence) => {
  geofences.push(geofence);
};

/**
 * Remove a geofence
 */
export const removeGeofence = (geofenceId) => {
  geofences = geofences.filter(g => g.id !== geofenceId);
  activeGeofenceAlerts.delete(geofenceId);
};

/**
 * Check geofence status for current position
 */
const checkGeofenceStatus = (position) => {
  const matchingFences = checkGeofences(position, geofences);
  
  // Check for entering geofences
  matchingFences.forEach(fence => {
    if (!activeGeofenceAlerts.has(fence.id)) {
      activeGeofenceAlerts.add(fence.id);
      notifyGeofenceEvent('enter', fence, position);
    }
  });
  
  // Check for exiting geofences
  activeGeofenceAlerts.forEach(fenceId => {
    const fence = geofences.find(f => f.id === fenceId);
    if (fence && !matchingFences.includes(fence)) {
      activeGeofenceAlerts.delete(fenceId);
      notifyGeofenceEvent('exit', fence, position);
    }
  });
};

/**
 * Notify about geofence events
 */
const notifyGeofenceEvent = (event, geofence, position) => {
  locationListeners.forEach(listener => {
    try {
      if (listener.onGeofenceEvent) {
        listener.onGeofenceEvent(event, geofence, position);
      }
    } catch (error) {
      console.error('[Location] Geofence listener error:', error);
    }
  });
};

/**
 * Calculate distance to a point
 */
export const distanceTo = (targetLat, targetLon) => {
  if (!currentLocation) return null;
  
  return calculateDistance(
    currentLocation.latitude,
    currentLocation.longitude,
    targetLat,
    targetLon
  );
};

/**
 * Check if within radius of a point
 */
export const isWithinRadiusOf = (centerLat, centerLon, radius) => {
  if (!currentLocation) return false;
  
  return isWithinRadius(
    { latitude: centerLat, longitude: centerLon },
    currentLocation,
    radius
  );
};

/**
 * Get geofence status
 */
export const getGeofenceStatus = () => {
  return {
    geofences,
    activeAlerts: Array.from(activeGeofenceAlerts),
    isInsideGeofence: activeGeofenceAlerts.size > 0,
  };
};

/**
 * Get address from coordinates (reverse geocoding)
 */
export const reverseGeocode = async (latitude, longitude) => {
  try {
    const results = await Location.reverseGeocodeAsync({
      latitude,
      longitude,
    });
    
    if (results && results.length > 0) {
      const address = results[0];
      return {
        street: address.street,
        city: address.city,
        region: address.region,
        country: address.country,
        postalCode: address.postalCode,
        formatted: `${address.street || ''}, ${address.city || ''}, ${address.region || ''}`.trim(),
      };
    }
    return null;
  } catch (error) {
    console.error('[Location] Geocoding error:', error);
    return null;
  }
};

/**
 * Get coordinates from address (forward geocoding)
 */
export const geocodeAddress = async (address) => {
  try {
    const results = await Location.geocodeAsync(address);
    
    if (results && results.length > 0) {
      return {
        latitude: results[0].latitude,
        longitude: results[0].longitude,
      };
    }
    return null;
  } catch (error) {
    console.error('[Location] Geocoding error:', error);
    return null;
  }
};

/**
 * Check if location services are enabled
 */
export const isLocationEnabled = async () => {
  return await Location.hasServicesEnabledAsync();
};

/**
 * Get permission status
 */
export const getPermissionStatus = async () => {
  const foreground = await Location.getForegroundPermissionsAsync();
  let background = { status: 'unknown' };
  
  try {
    background = await Location.getBackgroundPermissionsAsync();
  } catch (e) {
    // Background permissions not available on all platforms
  }
  
  return {
    foreground: foreground.status,
    background: background.status,
  };
};

export default {
  initializeLocationService,
  startLocationTracking,
  stopLocationTracking,
  getCurrentLocation,
  getCachedLocation,
  addLocationListener,
  setGeofences,
  addGeofence,
  removeGeofence,
  distanceTo,
  isWithinRadiusOf,
  getGeofenceStatus,
  reverseGeocode,
  geocodeAddress,
  isLocationEnabled,
  getPermissionStatus,
};

