/**
 * SWARMNODE Map Data Context
 * Provides map data, markers, alerts, and affected areas throughout the app
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  fetchMarkers,
  fetchAlerts,
  fetchAffectedAreas,
  fetchGeofences,
  subscribeToMarkers,
  subscribeToAlerts,
  createMarker,
  updateMarker,
  deleteMarker,
  createAlert,
  submitUserReport,
  fetchUserReports,
  updateReportStatus,
  createAffectedArea,
} from '../services/supabase';
import { supabase } from '../services/supabase';
import {
  cacheMarkers,
  getCachedMarkers,
  cacheAlerts,
  getCachedAlerts,
  cacheMapState,
  getCachedMapState,
} from '../services/offlineStorage';
import { setGeofences as setLocationGeofences } from '../services/locationService';
import { broadcastMarkerUpdate, addMeshListener } from '../services/meshNetwork';
import { showEmergencyAlert, showGeofenceAlert } from '../services/notificationService';
import { useNetwork } from './NetworkContext';
import { useAuth } from './AuthContext';
import { MAP_CONFIG, DEMO_MARKERS, ZONE_CIRCLES, MARKER_TYPES, MARKER_STATUS } from '../utils/constants';

const MapDataContext = createContext({});

export const useMapData = () => {
  const context = useContext(MapDataContext);
  if (!context) {
    throw new Error('useMapData must be used within a MapDataProvider');
  }
  return context;
};

export const MapDataProvider = ({ children }) => {
  const { isOnline, meshInitialized, broadcastMeshAlert } = useNetwork();
  const { user, isDemoMode } = useAuth();
  
  // Check if we can use Supabase
  // If Supabase client is initialized (even if env vars are missing), we can use it
  // This handles cases where credentials are set in app.json or elsewhere
  // If user can login, supabase client is initialized, so we can use it
  const isSupabaseAvailable = supabase !== null && supabase !== undefined;
  
  // We can use Supabase if:
  // 1. We're online
  // 2. Supabase client is initialized (available)
  // 3. We have a user
  // 4. User has a valid Supabase session (even if it's a demo account that authenticated with Supabase)
  // Note: Demo accounts that authenticate with Supabase (demo-citizen@swarmnode.local, etc.) 
  // will have isDemo: false or undefined, so they can use Supabase normally
  // Only local demo users (without Supabase auth) have isDemo: true
  const canUseSupabase = isOnline && isSupabaseAvailable && user && (user.isDemo !== true);
  
  // Debug Supabase status
  useEffect(() => {
    if (__DEV__) {
      console.log('[MapData] Supabase Status:', {
        isOnline,
        isDemoMode,
        isSupabaseAvailable,
        hasUser: !!user,
        userIsDemo: user?.isDemo,
        canUseSupabase,
      });
    }
  }, [isOnline, isDemoMode, isSupabaseAvailable, user, canUseSupabase]);
  
  // Map data state
  const [markers, setMarkers] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [affectedAreas, setAffectedAreas] = useState([]);
  const [geofences, setGeofences] = useState([]);
  const [userReports, setUserReports] = useState([]);
  
  // UI state
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [selectedMarker, setSelectedMarker] = useState(null);
  const [selectedArea, setSelectedArea] = useState(null);
  
  // Map region
  const [region, setRegion] = useState(MAP_CONFIG.initialRegion);
  const [cachedRegion, setCachedRegion] = useState(null);
  
  // Subscriptions
  const markersSubscription = useRef(null);
  const alertsSubscription = useRef(null);
  const meshListenerUnsubscribe = useRef(null);

  // Initialize data
  useEffect(() => {
    initializeData();
    setupMeshListener();
    
    return () => {
      // Cleanup subscriptions
      if (markersSubscription.current) {
        markersSubscription.current.unsubscribe();
      }
      if (alertsSubscription.current) {
        alertsSubscription.current.unsubscribe();
      }
      if (meshListenerUnsubscribe.current) {
        meshListenerUnsubscribe.current();
      }
    };
  }, []);

  // Reload when coming back online
  useEffect(() => {
    if (isOnline && isSupabaseAvailable) {
      console.log('[MapData] Coming online, refreshing data and setting up subscriptions');
      refreshOnlineData();
      setupRealtimeSubscriptions();
      // Sync mesh markers after a short delay to ensure Supabase is ready
      setTimeout(() => {
        syncMeshMarkersToSupabase();
      }, 2000);
    } else if (!isOnline) {
      // Clean up subscriptions when going offline
      if (markersSubscription.current) {
        markersSubscription.current.unsubscribe();
        markersSubscription.current = null;
      }
      if (alertsSubscription.current) {
        alertsSubscription.current.unsubscribe();
        alertsSubscription.current = null;
      }
    }
  }, [isOnline, isSupabaseAvailable, syncMeshMarkersToSupabase]);

  // Setup geofencing
  useEffect(() => {
    if (geofences.length > 0) {
      setLocationGeofences(geofences);
    }
  }, [geofences]);

  const initializeData = async () => {
    try {
      setLoading(true);
      
      // First, load cached data
      await loadCachedData();
      
      // Then try to fetch fresh data if online
      if (isOnline) {
        await refreshOnlineData();
        setupRealtimeSubscriptions();
      }
    } catch (err) {
      console.error('[MapData] Initialization error:', err);
      setError(err.message);
      
      // Use demo data as fallback
      setMarkers(DEMO_MARKERS);
    } finally {
      setLoading(false);
    }
  };

  const loadCachedData = async () => {
    try {
      const [cachedMarkers, cachedAlerts, cachedMapState] = await Promise.all([
        getCachedMarkers(),
        getCachedAlerts(),
        getCachedMapState(),
      ]);

      if (cachedMarkers && cachedMarkers.length > 0) {
        setMarkers(cachedMarkers);
      }
      
      if (cachedAlerts && cachedAlerts.length > 0) {
        setAlerts(cachedAlerts);
      }
      
      if (cachedMapState) {
        if (cachedMapState.region) {
          setCachedRegion(cachedMapState.region);
        }
        if (cachedMapState.affectedAreas) {
          setAffectedAreas(cachedMapState.affectedAreas);
        }
      }
    } catch (err) {
      console.error('[MapData] Error loading cached data:', err);
    }
  };

  const refreshOnlineData = async () => {
    // Try to fetch if Supabase is available and online
    // Always try to fetch if Supabase is available, even if canUseSupabase is false
    // This ensures data is loaded if Supabase is available but user is in demo mode
    if (!isOnline || !isSupabaseAvailable) {
      console.log('[MapData] Skipping refresh - offline or no Supabase');
      return;
    }
    
    // Sync mesh markers to Supabase when coming back online
    await syncMeshMarkersToSupabase();
    
    try {
      console.log('[MapData] Fetching fresh data...');
      const [freshMarkers, freshAlerts, freshAreas, freshGeofences] = await Promise.all([
        fetchMarkers().catch(err => {
          console.error('[MapData] Error fetching markers:', err);
          return [];
        }),
        fetchAlerts().catch(err => {
          console.error('[MapData] Error fetching alerts:', err);
          return [];
        }),
        fetchAffectedAreas().catch(err => {
          console.error('[MapData] Error fetching areas:', err);
          return [];
        }),
        fetchGeofences().catch(err => {
          console.error('[MapData] Error fetching geofences:', err);
          return [];
        }),
      ]);

      console.log('[MapData] Fetched:', {
        markers: freshMarkers?.length || 0,
        alerts: freshAlerts?.length || 0,
        areas: freshAreas?.length || 0,
      });

      if (freshMarkers) {
        // Filter fresh markers to only include valid ones
        // IMPORTANT: Exclude disabled markers and ensure they have valid coordinates
        const validFreshMarkers = freshMarkers.filter(m => 
          m.latitude && 
          m.longitude && 
          typeof m.latitude === 'number' && 
          typeof m.longitude === 'number' &&
          !isNaN(m.latitude) && 
          !isNaN(m.longitude) &&
          m.status !== 'disabled' && // Explicitly exclude disabled markers
          (m.status === 'active' || m.status === 'verified') // Only active/verified markers
        );
        
        // Merge fresh markers with current to avoid losing locally added markers
        // But remove markers that were deleted (not in fresh list but were in current)
        setMarkers(current => {
          const freshIds = new Set(validFreshMarkers.map(m => m.id));
          // Keep only markers that are in fresh list or are local/demo markers
          // IMPORTANT: Don't remove Supabase markers that were just created locally
          // They will be synced via real-time subscriptions
          const kept = current.filter(m => 
            freshIds.has(m.id) || 
            m.id?.startsWith('demo_') || 
            m.id?.startsWith('local_') || 
            m.id?.startsWith('fallback_') ||
            m.id?.startsWith('mesh-') || // Keep mesh markers
            m.isMeshMarker === true // Keep mesh markers by flag
          );
          
          // Now merge fresh markers
          const merged = [...kept];
          validFreshMarkers.forEach(fresh => {
            const existingIndex = merged.findIndex(m => m.id === fresh.id);
            if (existingIndex >= 0) {
              merged[existingIndex] = fresh; // Update existing
            } else {
              merged.push(fresh); // Add new
            }
          });
          console.log('[MapData] Merged markers:', { 
            kept: kept.length, 
            fresh: validFreshMarkers.length, 
            total: merged.length,
            currentBefore: current.length
          });
          return merged;
        });
        await cacheMarkers(validFreshMarkers);
      }
      
      if (freshAlerts) {
        setAlerts(freshAlerts);
        await cacheAlerts(freshAlerts);
      }
      
      if (freshAreas) {
        setAffectedAreas(freshAreas);
      }
      
      if (freshGeofences) {
        setGeofences(freshGeofences);
      }
      
      setLastUpdate(Date.now());
      
      // Cache the current state
      await cacheMapState({
        region,
        markers: freshMarkers || markers,
        affectedAreas: freshAreas || affectedAreas,
        timestamp: Date.now(),
      });
    } catch (err) {
      console.error('[MapData] Error refreshing online data:', err);
    }
  };

  const setupRealtimeSubscriptions = () => {
    // Skip if offline or no Supabase
    if (!isOnline || !isSupabaseAvailable) {
      console.log('[MapData] Skipping real-time subscriptions - offline or no Supabase');
      return;
    }

    // Clean up existing subscriptions
    if (markersSubscription.current) {
      markersSubscription.current.unsubscribe();
      markersSubscription.current = null;
    }
    if (alertsSubscription.current) {
      alertsSubscription.current.unsubscribe();
      alertsSubscription.current = null;
    }

    console.log('[MapData] Setting up real-time subscriptions...');

    // Subscribe to marker updates
    markersSubscription.current = subscribeToMarkers((payload) => {
      handleRealtimeMarkerUpdate(payload);
    });

    // Subscribe to alert updates
    alertsSubscription.current = subscribeToAlerts((payload) => {
      handleRealtimeAlertUpdate(payload);
    });
  };

  const handleRealtimeMarkerUpdate = async (payload) => {
    const { eventType, new: newRecord, old: oldRecord } = payload;

    console.log('[MapData] Real-time marker update:', eventType, {
      id: newRecord?.id || oldRecord?.id,
      status: newRecord?.status,
    });

    setMarkers(current => {
      switch (eventType) {
        case 'INSERT':
          // Only add if not already in list and has valid coordinates
          const exists = current.some(m => m.id === newRecord.id);
          if (!exists && newRecord.latitude && newRecord.longitude) {
            console.log('[MapData] Adding marker from real-time:', newRecord.id);
            return [...current, newRecord];
          }
          return current;
        case 'UPDATE':
          // Only update if marker exists in current list
          const hasMarker = current.some(m => m.id === newRecord.id);
          if (hasMarker && newRecord.latitude && newRecord.longitude) {
            console.log('[MapData] Updating marker from real-time:', newRecord.id);
            return current.map(m => m.id === newRecord.id ? newRecord : m);
          }
          return current;
        case 'DELETE':
          console.log('[MapData] Deleting marker from real-time:', oldRecord?.id);
          return current.filter(m => m.id !== oldRecord.id);
        default:
          return current;
      }
    });

    setLastUpdate(Date.now());
  };

  const handleRealtimeAlertUpdate = async (payload) => {
    const { eventType, new: newRecord } = payload;

    if (eventType === 'INSERT') {
      setAlerts(current => [newRecord, ...current]);
      
      // Show notification for new alerts
      await showEmergencyAlert(newRecord);
    }

    setLastUpdate(Date.now());
  };

  const setupMeshListener = () => {
    meshListenerUnsubscribe.current = addMeshListener((event) => {
      if (event.event === 'marker_update_received') {
        handleMeshMarkerUpdate(event.data);
      }
    });
  };

  const handleMeshMarkerUpdate = (data) => {
    console.log('[MapData] handleMeshMarkerUpdate called with:', {
      hasPayload: !!data.payload,
      hasData: !!data.data,
      dataKeys: Object.keys(data || {}),
      fullData: data
    });
    
    // Extract marker data from mesh message
    // The payload can be in different places depending on how the message was structured
    let markerData = null;
    
    if (data.payload) {
      // Standard case: payload contains the marker
      markerData = data.payload;
    } else if (data.data && data.data.payload) {
      // Nested case: data.payload contains the marker
      markerData = data.data.payload;
    } else if (data.data) {
      // Direct case: data itself is the marker
      markerData = data.data;
    } else if (data.id && data.latitude && data.longitude) {
      // The data itself is the marker
      markerData = data;
    } else {
      console.warn('[MapData] Could not extract marker data from mesh message:', data);
      return;
    }
    
    // Validate marker data
    if (!markerData || !markerData.id) {
      console.warn('[MapData] Invalid mesh marker data received:', {
        markerData,
        originalData: data
      });
      return;
    }
    
    // Ensure marker has required fields
    const completeMarker = {
      ...markerData,
      status: markerData.status || 'active',
      latitude: Number(markerData.latitude),
      longitude: Number(markerData.longitude),
      isMeshMarker: true, // Mark as mesh marker
      synced: false, // Not synced to Supabase yet
    };
    
    // Validate coordinates
    if (!completeMarker.latitude || !completeMarker.longitude ||
        typeof completeMarker.latitude !== 'number' || typeof completeMarker.longitude !== 'number' ||
        isNaN(completeMarker.latitude) || isNaN(completeMarker.longitude)) {
      console.warn('[MapData] Mesh marker has invalid coordinates:', completeMarker);
      return;
    }
    
    console.log('[MapData] Received mesh marker update:', {
      id: completeMarker.id,
      title: completeMarker.title,
      lat: completeMarker.latitude,
      lng: completeMarker.longitude,
    });
    
    setMarkers(current => {
      const exists = current.find(m => m.id === completeMarker.id);
      if (exists) {
        console.log('[MapData] Updating existing marker from mesh:', completeMarker.id);
        return current.map(m => m.id === completeMarker.id ? completeMarker : m);
      } else {
        console.log('[MapData] Adding new marker from mesh:', completeMarker.id);
        return [...current, completeMarker];
      }
    });

    setLastUpdate(Date.now());
    
    // Cache the marker locally (use functional update to get latest markers)
    setMarkers(current => {
      // Cache after state update
      setTimeout(() => {
        cacheMarkers(current).catch(err => {
          console.warn('[MapData] Failed to cache mesh marker:', err);
        });
      }, 0);
      return current; // Return unchanged, we already updated above
    });
  };

  // ==================== MARKER ACTIONS ====================

  const addMarker = useCallback(async (markerData) => {
    try {
      let newMarker;
      let isMeshMarker = false;
      
      // Check if we're in mesh/offline mode
      if (!isOnline || (meshInitialized && !canUseSupabase)) {
        // Create a local mesh marker
        console.log('[MapData] Creating marker in mesh/offline mode');
        const meshMarkerId = `mesh-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        
        newMarker = {
          id: meshMarkerId,
          ...markerData,
          status: markerData.status || 'active',
          latitude: Number(markerData.latitude),
          longitude: Number(markerData.longitude),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          isMeshMarker: true, // Flag to identify mesh markers
          synced: false, // Will be synced to Supabase when coming back online
        };
        
        isMeshMarker = true;
        console.log('[MapData] Mesh marker created:', newMarker.id, {
          latitude: newMarker.latitude,
          longitude: newMarker.longitude,
          title: newMarker.title,
        });
      } else {
        // Create marker in Supabase - this will work for both real accounts and demo accounts that authenticated with Supabase
        try {
          newMarker = await createMarker(markerData);
          
          if (!newMarker || !newMarker.id) {
            throw new Error('Marker created but invalid response received');
          }
          
          console.log('[MapData] Marker created successfully in Supabase:', newMarker.id, {
            latitude: newMarker.latitude,
            longitude: newMarker.longitude,
            title: newMarker.title,
          });
        } catch (supabaseError) {
          // If Supabase creation fails, fall back to mesh marker
          console.warn('[MapData] Supabase marker creation failed, creating mesh marker instead:', supabaseError);
          const meshMarkerId = `mesh-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
          
          newMarker = {
            id: meshMarkerId,
            ...markerData,
            status: markerData.status || 'active',
            latitude: Number(markerData.latitude),
            longitude: Number(markerData.longitude),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            isMeshMarker: true,
            synced: false,
          };
          
          isMeshMarker = true;
        }
      }
      
      // Validate marker has coordinates before adding
      if (!newMarker.latitude || !newMarker.longitude || 
          typeof newMarker.latitude !== 'number' || typeof newMarker.longitude !== 'number' ||
          isNaN(newMarker.latitude) || isNaN(newMarker.longitude)) {
        console.error('[MapData] Marker missing or invalid coordinates:', {
          id: newMarker.id,
          latitude: newMarker.latitude,
          longitude: newMarker.longitude,
          latType: typeof newMarker.latitude,
          lngType: typeof newMarker.longitude,
          fullMarker: newMarker
        });
        throw new Error('Marker created but missing or invalid coordinates');
      }
      
      // Ensure marker has all required fields
      const completeMarker = {
        ...newMarker,
        status: newMarker.status || 'active',
        latitude: Number(newMarker.latitude), // Ensure it's a number
        longitude: Number(newMarker.longitude), // Ensure it's a number
      };
      
      console.log('[MapData] Complete marker before adding to state:', {
        id: completeMarker.id,
        title: completeMarker.title,
        latitude: completeMarker.latitude,
        longitude: completeMarker.longitude,
        latType: typeof completeMarker.latitude,
        lngType: typeof completeMarker.longitude,
        status: completeMarker.status,
        type: completeMarker.type,
      });
      
      // Add to local state immediately for instant UI update
      setMarkers(current => {
        const exists = current.some(m => m.id === completeMarker.id);
        if (exists) {
          console.log('[MapData] Updating existing marker:', completeMarker.id);
          return current.map(m => m.id === completeMarker.id ? completeMarker : m);
        }
        console.log('[MapData] Adding new marker to state:', completeMarker.id, 'Total markers:', current.length + 1);
        const newState = [...current, completeMarker];
        console.log('[MapData] New state markers count:', newState.length);
        return newState;
      });
      
      // Broadcast via mesh if available (always broadcast, even for Supabase markers)
      if (meshInitialized) {
        try {
          await broadcastMarkerUpdate(completeMarker);
          console.log('[MapData] Marker broadcasted via mesh:', completeMarker.id);
        } catch (meshError) {
          console.warn('[MapData] Mesh broadcast failed:', meshError);
          // Don't fail the whole operation if mesh fails
        }
      }
      
      // Cache mesh markers locally for offline persistence
      if (isMeshMarker) {
        try {
          const currentMarkers = markers;
          await cacheMarkers([...currentMarkers, completeMarker]);
          console.log('[MapData] Mesh marker cached locally:', completeMarker.id);
        } catch (cacheError) {
          console.warn('[MapData] Failed to cache mesh marker:', cacheError);
        }
      }
      
      // Don't refresh immediately - the marker was just added and is already in state
      // Real-time subscriptions will handle updates from other users
      // We don't need to refresh because:
      // 1. The marker is already in local state
      // 2. Real-time subscriptions will sync with other users
      // 3. Refresh would bring back deleted markers that shouldn't be there
      // Only refresh if explicitly needed (e.g., user pulls to refresh)
      
      return { success: true, marker: completeMarker, isMeshMarker };
    } catch (err) {
      console.error('[MapData] Error adding marker:', err);
      // Return error
      return { 
        success: false, 
        error: err.message || 'Failed to create marker. Please check your connection and try again.' 
      };
    }
  }, [isSupabaseAvailable, meshInitialized, isOnline, canUseSupabase, markers]);
  
  // Sync mesh markers to Supabase when coming back online
  const syncMeshMarkersToSupabase = useCallback(async () => {
    if (!isOnline || !isSupabaseAvailable || !canUseSupabase) {
      return;
    }
    
    // Find all unsynced mesh markers
    const unsyncedMarkers = markers.filter(m => 
      (m.isMeshMarker === true || m.id?.startsWith('mesh-')) && 
      m.synced !== true
    );
    
    if (unsyncedMarkers.length === 0) {
      return;
    }
    
    console.log('[MapData] Syncing', unsyncedMarkers.length, 'mesh markers to Supabase...');
    
    for (const meshMarker of unsyncedMarkers) {
      try {
        // Remove mesh-specific fields before syncing
        const { id, isMeshMarker, synced, created_at, updated_at, ...markerData } = meshMarker;
        
        // Create marker in Supabase
        const supabaseMarker = await createMarker(markerData);
        
        if (supabaseMarker && supabaseMarker.id) {
          // Update local state to replace mesh marker with Supabase marker
          setMarkers(current => {
            return current.map(m => 
              m.id === meshMarker.id ? { ...supabaseMarker, synced: true } : m
            );
          });
          
          console.log('[MapData] Synced mesh marker to Supabase:', meshMarker.id, '->', supabaseMarker.id);
        }
      } catch (error) {
        console.error('[MapData] Failed to sync mesh marker to Supabase:', meshMarker.id, error);
        // Keep the mesh marker for now, will retry on next sync
      }
    }
  }, [isOnline, isSupabaseAvailable, canUseSupabase, markers]);

  const editMarker = useCallback(async (markerId, updates) => {
    try {
      // Update local state immediately for instant UI update
      let updatedMarker = null;
      setMarkers(current => {
        const updated = current.map(m => {
          if (m.id === markerId) {
            updatedMarker = { ...m, ...updates, updated_at: new Date().toISOString() };
            return updatedMarker;
          }
          return m;
        });
        console.log('[MapData] Updated marker in state:', markerId, 'Updates:', updates);
        return updated;
      });
      
      // Try to update in Supabase if available
      if (isSupabaseAvailable) {
        try {
          const supabaseUpdated = await updateMarker(markerId, updates);
          // Update with Supabase response if available
          if (supabaseUpdated && supabaseUpdated.id) {
            setMarkers(current => 
              current.map(m => m.id === markerId ? supabaseUpdated : m)
            );
            return { success: true, marker: supabaseUpdated };
          }
        } catch (supabaseError) {
          console.warn('[MapData] Failed to update in Supabase, but updated locally:', supabaseError);
          // Marker already updated in local state, so continue
        }
      }
      
      // Return the locally updated marker
      return { success: true, marker: updatedMarker || { id: markerId, ...updates } };
    } catch (err) {
      console.error('[MapData] Error updating marker:', err);
      return { success: false, error: err.message };
    }
  }, [isSupabaseAvailable]);

  const removeMarker = useCallback(async (markerId) => {
    try {
      // Remove from local state immediately
      setMarkers(current => {
        const filtered = current.filter(m => m.id !== markerId);
        console.log('[MapData] Removed marker from state:', markerId, 'Remaining:', filtered.length);
        return filtered;
      });
      
      // Try to delete from Supabase if available
      if (isSupabaseAvailable) {
        try {
          await deleteMarker(markerId);
          console.log('[MapData] Marker deleted from Supabase:', markerId);
        } catch (supabaseError) {
          console.warn('[MapData] Failed to delete from Supabase, but removed locally:', supabaseError);
          // Marker already removed from local state, so continue
        }
      }
      
      return { success: true };
    } catch (err) {
      console.error('[MapData] Error removing marker:', err);
      // Even if there's an error, try to remove from local state
      setMarkers(current => current.filter(m => m.id !== markerId));
      return { success: false, error: err.message };
    }
  }, [isSupabaseAvailable]);

  // ==================== ALERT ACTIONS ====================

  const sendAlert = useCallback(async (alertData) => {
    try {
      let newAlert;
      
      // Try Supabase first if available
      if (isSupabaseAvailable) {
        try {
          newAlert = await createAlert(alertData);
          // If createAlert returned a demo alert (no session), treat it as local
          if (newAlert.isDemo) {
            setAlerts(current => [newAlert, ...current]);
            return { success: true, alert: newAlert, demo: true };
          }
          // Real Supabase alert - refresh list
          await refreshOnlineData();
        } catch (supabaseError) {
          console.warn('[MapData] Supabase alert creation failed, creating locally:', supabaseError);
          // Fall through to local creation
          newAlert = null;
        }
      }
      
      // If Supabase failed or not available, create locally
      if (!newAlert || newAlert.isDemo) {
        const { broadcastToMesh, ...cleanAlertData } = alertData;
        newAlert = { 
          ...cleanAlertData, 
          id: 'local_' + Date.now(), 
          synced: false,
          isDemo: isDemoMode || !isSupabaseAvailable,
          created_at: new Date().toISOString(),
        };
      }
      
      setAlerts(current => [newAlert, ...current]);
      
      // Broadcast via mesh if enabled (even in demo mode for demo purposes)
      const shouldBroadcast = alertData.broadcastToMesh || newAlert.broadcast_to_mesh;
      if (meshInitialized && shouldBroadcast) {
        await broadcastMeshAlert(newAlert);
      }
      
      return { success: true, alert: newAlert, demo: isDemoMode };
    } catch (err) {
      console.error('[MapData] Error sending alert:', err);
      return { success: false, error: err.message };
    }
  }, [canUseSupabase, isDemoMode, meshInitialized, broadcastMeshAlert]);

  // ==================== USER REPORTS ====================

  const reportProblem = useCallback(async (reportData) => {
    console.log('[MapData] reportProblem called:', { canUseSupabase, isOnline, isDemoMode, reportData });
    try {
      // Always try Supabase first if available, even if canUseSupabase is false
      if (isSupabaseAvailable && user && !user.isDemo) {
        try {
          console.log('[MapData] Submitting report to Supabase...');
          const report = await submitUserReport(reportData);
          console.log('[MapData] Report submitted successfully:', report);
          setUserReports(current => [...current, report]);
          return { success: true, report };
        } catch (supabaseError) {
          console.warn('[MapData] Supabase submit failed, creating local report:', supabaseError);
          // Fall through to local creation
        }
      }
      
      // Demo mode or offline - create locally
      console.log('[MapData] Creating local report');
      const localReport = { 
        ...reportData, 
        id: 'local_' + Date.now(), 
        synced: false,
        isDemo: isDemoMode || !isSupabaseAvailable,
        created_at: new Date().toISOString(),
        status: 'pending',
      };
      setUserReports(current => [...current, localReport]);
      return { success: true, report: localReport, offline: !isOnline, demo: isDemoMode || !isSupabaseAvailable };
    } catch (err) {
      console.error('[MapData] Error submitting report:', err);
      return { success: false, error: err.message || String(err) };
    }
  }, [canUseSupabase, isOnline, isDemoMode, isSupabaseAvailable, user]);

  // ==================== AFFECTED AREAS ====================

  const getAffectedAreaCircles = useCallback((area) => {
    return [
      {
        center: { latitude: area.latitude, longitude: area.longitude },
        ...ZONE_CIRCLES.epicenter,
        radius: area.epicenterRadius || ZONE_CIRCLES.epicenter.radius,
      },
      {
        center: { latitude: area.latitude, longitude: area.longitude },
        ...ZONE_CIRCLES.innerZone,
        radius: area.innerRadius || ZONE_CIRCLES.innerZone.radius,
      },
      {
        center: { latitude: area.latitude, longitude: area.longitude },
        ...ZONE_CIRCLES.middleZone,
        radius: area.middleRadius || ZONE_CIRCLES.middleZone.radius,
      },
      {
        center: { latitude: area.latitude, longitude: area.longitude },
        ...ZONE_CIRCLES.outerZone,
        radius: area.outerRadius || ZONE_CIRCLES.outerZone.radius,
      },
    ];
  }, []);

  // ==================== USER REPORTS MANAGEMENT ====================

  const fetchPendingReports = useCallback(async () => {
    try {
      if (canUseSupabase) {
        const reports = await fetchUserReports(false);
        console.log('[MapData] Fetched reports:', reports?.length || 0);
        // Filter only pending reports
        const pending = reports.filter(r => r.status === 'pending');
        console.log('[MapData] Pending reports:', pending.length);
        return pending;
      }
      console.log('[MapData] Cannot use Supabase, returning empty array');
      return [];
    } catch (err) {
      console.error('[MapData] Error fetching pending reports:', err);
      return [];
    }
  }, [canUseSupabase]);

  const handleAcceptIssue = useCallback(async (reportId, reportData) => {
    try {
      if (canUseSupabase) {
        // Update report status to verified
        await updateReportStatus(reportId, 'verified');
        
        // Create a marker on the map for everyone to see
        const markerData = {
          title: reportData.title,
          description: reportData.description || '',
          type: MARKER_TYPES.USER_REPORT,
          latitude: reportData.latitude,
          longitude: reportData.longitude,
          status: MARKER_STATUS.ACTIVE,
          created_by: reportData.user_id,
        };
        
        const result = await addMarker(markerData);
        if (result.success) {
          return { success: true };
        } else {
          return { success: false, error: result.error || 'Failed to create marker' };
        }
      }
      return { success: false, error: 'Not connected to database' };
    } catch (err) {
      console.error('[MapData] Error accepting issue:', err);
      return { success: false, error: err.message };
    }
  }, [canUseSupabase, addMarker]);

  const handleRejectIssue = useCallback(async (reportId) => {
    try {
      if (canUseSupabase) {
        await updateReportStatus(reportId, 'rejected', 'Rejected by authority');
        return { success: true };
      }
      return { success: false, error: 'Not connected to database' };
    } catch (err) {
      console.error('[MapData] Error rejecting issue:', err);
      return { success: false, error: err.message };
    }
  }, [canUseSupabase]);

  // ==================== AFFECTED AREAS MANAGEMENT ====================

  const addAffectedArea = useCallback(async (areaData) => {
    try {
      if (canUseSupabase) {
        const newArea = await createAffectedArea(areaData);
        setAffectedAreas(current => [...current, newArea]);
        return { success: true, area: newArea };
      } else {
        // Demo mode - create locally
        const localArea = {
          ...areaData,
          id: 'area_' + Date.now(),
          synced: false,
          isDemo: isDemoMode,
          created_at: new Date().toISOString(),
        };
        setAffectedAreas(current => [...current, localArea]);
        return { success: true, area: localArea, demo: isDemoMode };
      }
    } catch (err) {
      console.error('[MapData] Error creating affected area:', err);
      return { success: false, error: err.message };
    }
  }, [canUseSupabase, isDemoMode]);

  // ==================== FILTERING ====================

  const getMarkersByType = useCallback((type) => {
    return markers.filter(m => m.type === type);
  }, [markers]);

  const getActiveMarkers = useCallback(() => {
    return markers.filter(m => m.status !== 'disabled');
  }, [markers]);

  const getDisabledMarkers = useCallback(() => {
    return markers.filter(m => m.status === 'disabled');
  }, [markers]);

  const getAlertsBySeverity = useCallback((severity) => {
    return alerts.filter(a => a.severity === severity);
  }, [alerts]);

  const value = {
    // Data
    markers,
    alerts,
    affectedAreas,
    geofences,
    userReports,
    region,
    cachedRegion,
    
    // State
    loading,
    error,
    lastUpdate,
    selectedMarker,
    selectedArea,
    
    // Setters
    setRegion,
    setSelectedMarker,
    setSelectedArea,
    
    // Actions
    addMarker,
    editMarker,
    removeMarker,
    sendAlert,
    reportProblem,
    fetchPendingReports,
    handleAcceptIssue,
    handleRejectIssue,
    addAffectedArea,
    refresh: refreshOnlineData,
    
    // Helpers
    getAffectedAreaCircles,
    getMarkersByType,
    getActiveMarkers,
    getDisabledMarkers,
    getAlertsBySeverity,
    
    // For offline map
    getCachedData: () => ({
      markers,
      alerts,
      affectedAreas,
      region: cachedRegion || region,
    }),
  };

  return (
    <MapDataContext.Provider value={value}>
      {children}
    </MapDataContext.Provider>
  );
};

export default MapDataContext;

