/**
 * SWARMNODE Helper Functions
 * Utility functions used throughout the app
 */

import { format, formatDistanceToNow, isToday, isYesterday } from 'date-fns';

/**
 * Generate a unique ID
 */
export const generateId = () => {
  return 'xxxx-xxxx-xxxx-xxxx'.replace(/x/g, () => {
    return Math.floor(Math.random() * 16).toString(16);
  });
};

/**
 * Calculate distance between two coordinates (Haversine formula)
 * @param {number} lat1 - Latitude of point 1
 * @param {number} lon1 - Longitude of point 1
 * @param {number} lat2 - Latitude of point 2
 * @param {number} lon2 - Longitude of point 2
 * @returns {number} Distance in meters
 */
export const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

/**
 * Format distance for display
 * @param {number} meters - Distance in meters
 * @returns {string} Formatted distance string
 */
export const formatDistance = (meters) => {
  if (meters < 1000) {
    return `${Math.round(meters)}m`;
  }
  return `${(meters / 1000).toFixed(1)}km`;
};

/**
 * Check if a point is within a radius
 * @param {Object} center - {latitude, longitude}
 * @param {Object} point - {latitude, longitude}
 * @param {number} radius - Radius in meters
 * @returns {boolean}
 */
export const isWithinRadius = (center, point, radius) => {
  const distance = calculateDistance(
    center.latitude,
    center.longitude,
    point.latitude,
    point.longitude
  );
  return distance <= radius;
};

/**
 * Format timestamp for display
 * @param {Date|string|number} timestamp
 * @returns {string}
 */
export const formatTimestamp = (timestamp) => {
  const date = new Date(timestamp);
  
  if (isToday(date)) {
    return format(date, 'HH:mm');
  }
  
  if (isYesterday(date)) {
    return `Yesterday ${format(date, 'HH:mm')}`;
  }
  
  return format(date, 'dd/MM/yyyy HH:mm');
};

/**
 * Get relative time string
 * @param {Date|string|number} timestamp
 * @returns {string}
 */
export const getRelativeTime = (timestamp) => {
  return formatDistanceToNow(new Date(timestamp), { addSuffix: true });
};

/**
 * Compress an image for transmission
 * @param {string} base64Image - Base64 encoded image
 * @param {number} quality - Quality 0-1
 * @returns {Promise<string>} Compressed base64 image
 */
export const compressImage = async (base64Image, quality = 0.5) => {
  // For React Native, we'd use expo-image-manipulator
  // This is a placeholder that returns the original
  return base64Image;
};

/**
 * Validate coordinates
 * @param {number} latitude
 * @param {number} longitude
 * @returns {boolean}
 */
export const isValidCoordinate = (latitude, longitude) => {
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
};

/**
 * Get marker icon based on type
 * @param {string} type - Marker type
 * @returns {string} Icon name
 */
export const getMarkerIcon = (type) => {
  const icons = {
    medical: '🏥',
    shelter: '🏠',
    hazard: '⚠️',
    warning: '🔶',
    food: '🍞',
    water: '💧',
    power: '⚡',
    communication: '📡',
    evacuation: '🚨',
    authority: '👮',
    user_report: '📍',
  };
  return icons[type] || '📍';
};

/**
 * Get alert icon based on type
 * @param {string} type - Alert type
 * @returns {string} Icon/emoji
 */
export const getAlertIcon = (type) => {
  const icons = {
    earthquake: '🌍',
    flood: '🌊',
    fire: '🔥',
    storm: '⛈️',
    chemical: '☢️',
    nuclear: '☢️',
    terrorist: '🚨',
    evacuation: '🚪',
    shelter: '🏠',
    all_clear: '✅',
    general: '📢',
  };
  return icons[type] || '📢';
};

/**
 * Truncate text with ellipsis
 * @param {string} text
 * @param {number} maxLength
 * @returns {string}
 */
export const truncateText = (text, maxLength = 100) => {
  if (!text || text.length <= maxLength) return text;
  return text.substring(0, maxLength - 3) + '...';
};

/**
 * Parse JSON safely
 * @param {string} jsonString
 * @param {any} defaultValue
 * @returns {any}
 */
export const safeJsonParse = (jsonString, defaultValue = null) => {
  try {
    return JSON.parse(jsonString);
  } catch {
    return defaultValue;
  }
};

/**
 * Debounce function
 * @param {Function} func
 * @param {number} wait
 * @returns {Function}
 */
export const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

/**
 * Throttle function
 * @param {Function} func
 * @param {number} limit
 * @returns {Function}
 */
export const throttle = (func, limit) => {
  let inThrottle;
  return function executedFunction(...args) {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
};

/**
 * Get region for coordinates (for map)
 * @param {Array} coordinates - Array of {latitude, longitude}
 * @returns {Object} Region object for react-native-maps
 */
export const getRegionForCoordinates = (coordinates) => {
  if (!coordinates || coordinates.length === 0) {
    return null;
  }

  let minLat = coordinates[0].latitude;
  let maxLat = coordinates[0].latitude;
  let minLon = coordinates[0].longitude;
  let maxLon = coordinates[0].longitude;

  coordinates.forEach((coord) => {
    minLat = Math.min(minLat, coord.latitude);
    maxLat = Math.max(maxLat, coord.latitude);
    minLon = Math.min(minLon, coord.longitude);
    maxLon = Math.max(maxLon, coord.longitude);
  });

  const midLat = (minLat + maxLat) / 2;
  const midLon = (minLon + maxLon) / 2;
  const deltaLat = (maxLat - minLat) * 1.2;
  const deltaLon = (maxLon - minLon) * 1.2;

  return {
    latitude: midLat,
    longitude: midLon,
    latitudeDelta: Math.max(deltaLat, 0.02),
    longitudeDelta: Math.max(deltaLon, 0.02),
  };
};

/**
 * Create mesh message packet
 * @param {string} type - Message type
 * @param {Object} payload - Message payload
 * @param {string} senderId - Sender ID
 * @returns {Object} Message packet
 */
export const createMeshMessage = (type, payload, senderId) => {
  return {
    id: generateId(),
    type,
    payload,
    senderId,
    timestamp: Date.now(),
    hops: 0,
    maxHops: 10,
  };
};

/**
 * Validate email format
 * @param {string} email
 * @returns {boolean}
 */
export const isValidEmail = (email) => {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
};

/**
 * Format phone number
 * @param {string} phone
 * @returns {string}
 */
export const formatPhoneNumber = (phone) => {
  const cleaned = ('' + phone).replace(/\D/g, '');
  const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);
  if (match) {
    return `(${match[1]}) ${match[2]}-${match[3]}`;
  }
  return phone;
};

/**
 * Check if device is in a geofenced area
 * @param {Object} position - Current position {latitude, longitude}
 * @param {Array} geofences - Array of geofence objects
 * @returns {Array} Matching geofences
 */
export const checkGeofences = (position, geofences) => {
  return geofences.filter((fence) =>
    isWithinRadius(
      { latitude: fence.latitude, longitude: fence.longitude },
      position,
      fence.radius
    )
  );
};

export default {
  generateId,
  calculateDistance,
  formatDistance,
  isWithinRadius,
  formatTimestamp,
  getRelativeTime,
  compressImage,
  isValidCoordinate,
  getMarkerIcon,
  getAlertIcon,
  truncateText,
  safeJsonParse,
  debounce,
  throttle,
  getRegionForCoordinates,
  createMeshMessage,
  isValidEmail,
  formatPhoneNumber,
  checkGeofences,
};

