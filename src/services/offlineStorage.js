/**
 * SWARMNODE Offline Storage Service
 * Handles local data persistence and caching for offline mode
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { STORAGE_KEYS, MAP_CONFIG } from '../utils/constants';

// Directory for storing offline tiles and assets
const CACHE_DIR = FileSystem.cacheDirectory + 'swarmnode/';
const TILES_DIR = CACHE_DIR + 'tiles/';
const ASSETS_DIR = CACHE_DIR + 'assets/';

/**
 * Initialize offline storage directories
 */
export const initializeOfflineStorage = async () => {
  try {
    // Create cache directories if they don't exist
    const cacheInfo = await FileSystem.getInfoAsync(CACHE_DIR);
    if (!cacheInfo.exists) {
      await FileSystem.makeDirectoryAsync(CACHE_DIR, { intermediates: true });
    }

    const tilesInfo = await FileSystem.getInfoAsync(TILES_DIR);
    if (!tilesInfo.exists) {
      await FileSystem.makeDirectoryAsync(TILES_DIR, { intermediates: true });
    }

    const assetsInfo = await FileSystem.getInfoAsync(ASSETS_DIR);
    if (!assetsInfo.exists) {
      await FileSystem.makeDirectoryAsync(ASSETS_DIR, { intermediates: true });
    }

    return { success: true };
  } catch (error) {
    console.error('[OfflineStorage] Initialization error:', error);
    return { success: false, error };
  }
};

// ==================== GENERIC STORAGE ====================

/**
 * Save data to AsyncStorage
 */
export const saveData = async (key, data) => {
  try {
    const jsonData = JSON.stringify(data);
    await AsyncStorage.setItem(key, jsonData);
    return true;
  } catch (error) {
    console.error('[OfflineStorage] Save error:', error);
    return false;
  }
};

/**
 * Load data from AsyncStorage
 */
export const loadData = async (key, defaultValue = null) => {
  try {
    const jsonData = await AsyncStorage.getItem(key);
    if (jsonData) {
      return JSON.parse(jsonData);
    }
    return defaultValue;
  } catch (error) {
    console.error('[OfflineStorage] Load error:', error);
    return defaultValue;
  }
};

/**
 * Remove data from AsyncStorage
 */
export const removeData = async (key) => {
  try {
    await AsyncStorage.removeItem(key);
    return true;
  } catch (error) {
    console.error('[OfflineStorage] Remove error:', error);
    return false;
  }
};

/**
 * Clear all app data
 */
export const clearAllData = async () => {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const appKeys = keys.filter(key => key.startsWith('@swarmnode'));
    await AsyncStorage.multiRemove(appKeys);
    return true;
  } catch (error) {
    console.error('[OfflineStorage] Clear error:', error);
    return false;
  }
};

// ==================== MAP CACHE ====================

/**
 * Cache map markers
 */
export const cacheMarkers = async (markers) => {
  return await saveData(STORAGE_KEYS.CACHED_MARKERS, {
    markers,
    timestamp: Date.now(),
  });
};

/**
 * Get cached markers
 */
export const getCachedMarkers = async () => {
  const data = await loadData(STORAGE_KEYS.CACHED_MARKERS);
  return data?.markers || [];
};

/**
 * Cache alerts
 */
export const cacheAlerts = async (alerts) => {
  return await saveData(STORAGE_KEYS.CACHED_ALERTS, {
    alerts,
    timestamp: Date.now(),
  });
};

/**
 * Get cached alerts
 */
export const getCachedAlerts = async () => {
  const data = await loadData(STORAGE_KEYS.CACHED_ALERTS);
  return data?.alerts || [];
};

/**
 * Cache the entire map state
 */
export const cacheMapState = async (mapState) => {
  return await saveData(STORAGE_KEYS.CACHED_MAP, {
    ...mapState,
    timestamp: Date.now(),
  });
};

/**
 * Get cached map state
 */
export const getCachedMapState = async () => {
  return await loadData(STORAGE_KEYS.CACHED_MAP);
};

// ==================== MAP TILES ====================

/**
 * Download and cache a map tile
 */
export const cacheTile = async (x, y, zoom) => {
  try {
    const tileUrl = `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`;
    const localPath = `${TILES_DIR}${zoom}_${x}_${y}.png`;

    const fileInfo = await FileSystem.getInfoAsync(localPath);
    if (fileInfo.exists) {
      return localPath; // Already cached
    }

    const download = await FileSystem.downloadAsync(tileUrl, localPath);
    return download.uri;
  } catch (error) {
    console.error('[OfflineStorage] Tile cache error:', error);
    return null;
  }
};

/**
 * Get cached tile path
 */
export const getCachedTile = async (x, y, zoom) => {
  const localPath = `${TILES_DIR}${zoom}_${x}_${y}.png`;
  const fileInfo = await FileSystem.getInfoAsync(localPath);
  return fileInfo.exists ? localPath : null;
};

/**
 * Cache tiles for a region
 */
export const cacheRegionTiles = async (region, zoomLevels = [14, 15, 16], onProgress) => {
  const tiles = [];
  let completed = 0;
  let total = 0;

  // Calculate tile coordinates for the region at each zoom level
  for (const zoom of zoomLevels) {
    const tileCoords = getTilesForRegion(region, zoom);
    total += tileCoords.length;
    
    for (const { x, y } of tileCoords) {
      try {
        await cacheTile(x, y, zoom);
        completed++;
        tiles.push({ x, y, zoom });
        
        if (onProgress) {
          onProgress(completed / total);
        }
      } catch (error) {
        console.error(`[OfflineStorage] Failed to cache tile ${zoom}/${x}/${y}`);
      }
    }
  }

  // Save tile index
  await saveData(STORAGE_KEYS.TILE_CACHE, {
    tiles,
    region,
    timestamp: Date.now(),
  });

  return tiles;
};

/**
 * Calculate tile coordinates for a region
 */
const getTilesForRegion = (region, zoom) => {
  const tiles = [];
  
  const minLat = region.latitude - region.latitudeDelta / 2;
  const maxLat = region.latitude + region.latitudeDelta / 2;
  const minLon = region.longitude - region.longitudeDelta / 2;
  const maxLon = region.longitude + region.longitudeDelta / 2;

  const minTileX = Math.floor(lonToTileX(minLon, zoom));
  const maxTileX = Math.floor(lonToTileX(maxLon, zoom));
  const minTileY = Math.floor(latToTileY(maxLat, zoom));
  const maxTileY = Math.floor(latToTileY(minLat, zoom));

  for (let x = minTileX; x <= maxTileX; x++) {
    for (let y = minTileY; y <= maxTileY; y++) {
      tiles.push({ x, y });
    }
  }

  return tiles;
};

/**
 * Convert longitude to tile X coordinate
 */
const lonToTileX = (lon, zoom) => {
  return ((lon + 180) / 360) * Math.pow(2, zoom);
};

/**
 * Convert latitude to tile Y coordinate
 */
const latToTileY = (lat, zoom) => {
  return (
    ((1 -
      Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) /
        Math.PI) /
      2) *
    Math.pow(2, zoom)
  );
};

/**
 * Get cached tile info
 */
export const getCachedTileInfo = async () => {
  return await loadData(STORAGE_KEYS.TILE_CACHE);
};

/**
 * Clear cached tiles
 */
export const clearCachedTiles = async () => {
  try {
    await FileSystem.deleteAsync(TILES_DIR, { idempotent: true });
    await FileSystem.makeDirectoryAsync(TILES_DIR, { intermediates: true });
    await removeData(STORAGE_KEYS.TILE_CACHE);
    return true;
  } catch (error) {
    console.error('[OfflineStorage] Clear tiles error:', error);
    return false;
  }
};

// ==================== OFFLINE MESSAGES ====================

/**
 * Save offline messages
 */
export const saveOfflineMessages = async (messages) => {
  return await saveData(STORAGE_KEYS.OFFLINE_MESSAGES, messages);
};

/**
 * Get offline messages
 */
export const getOfflineMessages = async () => {
  return await loadData(STORAGE_KEYS.OFFLINE_MESSAGES, []);
};

/**
 * Add offline message
 */
export const addOfflineMessage = async (message) => {
  const messages = await getOfflineMessages();
  messages.push({
    ...message,
    timestamp: Date.now(),
    synced: false,
  });
  return await saveOfflineMessages(messages);
};

/**
 * Mark message as synced
 */
export const markMessageSynced = async (messageId) => {
  const messages = await getOfflineMessages();
  const updated = messages.map(m => 
    m.id === messageId ? { ...m, synced: true } : m
  );
  return await saveOfflineMessages(updated);
};

/**
 * Get unsynced messages
 */
export const getUnsyncedMessages = async () => {
  const messages = await getOfflineMessages();
  return messages.filter(m => !m.synced);
};

// ==================== USER DATA ====================

/**
 * Save user data locally
 */
export const saveUserData = async (userData) => {
  return await saveData(STORAGE_KEYS.USER_DATA, userData);
};

/**
 * Get user data
 */
export const getUserData = async () => {
  return await loadData(STORAGE_KEYS.USER_DATA);
};

/**
 * Clear user data (on logout)
 */
export const clearUserData = async () => {
  try {
    await removeData(STORAGE_KEYS.USER_DATA);
    await removeData(STORAGE_KEYS.AUTH_TOKEN);
    return true;
  } catch (error) {
    console.error('[OfflineStorage] Clear user data error:', error);
    return false;
  }
};

/**
 * Save settings
 */
export const saveSettings = async (settings) => {
  return await saveData(STORAGE_KEYS.SETTINGS, settings);
};

/**
 * Get settings
 */
export const getSettings = async () => {
  return await loadData(STORAGE_KEYS.SETTINGS, {
    notifications: true,
    soundAlerts: true,
    vibration: true,
    autoDownloadMaps: true,
    meshNetworking: true,
    darkMode: true,
    language: 'en',
  });
};

// ==================== ASSET CACHING ====================

/**
 * Download and cache an asset (image, etc.)
 */
export const cacheAsset = async (url, filename) => {
  try {
    const localPath = ASSETS_DIR + filename;
    const fileInfo = await FileSystem.getInfoAsync(localPath);
    
    if (fileInfo.exists) {
      return localPath;
    }

    const download = await FileSystem.downloadAsync(url, localPath);
    return download.uri;
  } catch (error) {
    console.error('[OfflineStorage] Asset cache error:', error);
    return null;
  }
};

/**
 * Get cached asset path
 */
export const getCachedAsset = async (filename) => {
  const localPath = ASSETS_DIR + filename;
  const fileInfo = await FileSystem.getInfoAsync(localPath);
  return fileInfo.exists ? localPath : null;
};

/**
 * Get cache size
 */
export const getCacheSize = async () => {
  try {
    const cacheInfo = await FileSystem.getInfoAsync(CACHE_DIR, { size: true });
    return cacheInfo.size || 0;
  } catch (error) {
    console.error('[OfflineStorage] Get cache size error:', error);
    return 0;
  }
};

/**
 * Clear entire cache
 */
export const clearCache = async () => {
  try {
    await FileSystem.deleteAsync(CACHE_DIR, { idempotent: true });
    await initializeOfflineStorage();
    return true;
  } catch (error) {
    console.error('[OfflineStorage] Clear cache error:', error);
    return false;
  }
};

export default {
  initializeOfflineStorage,
  saveData,
  loadData,
  removeData,
  clearAllData,
  cacheMarkers,
  getCachedMarkers,
  cacheAlerts,
  getCachedAlerts,
  cacheMapState,
  getCachedMapState,
  cacheTile,
  getCachedTile,
  cacheRegionTiles,
  getCachedTileInfo,
  clearCachedTiles,
  saveOfflineMessages,
  getOfflineMessages,
  addOfflineMessage,
  markMessageSynced,
  getUnsyncedMessages,
  saveUserData,
  getUserData,
  clearUserData,
  saveSettings,
  getSettings,
  cacheAsset,
  getCachedAsset,
  getCacheSize,
  clearCache,
};

