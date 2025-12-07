/**
 * SWARMNODE useLocation Hook
 * Custom hook for location tracking and geofencing
 */

import { useState, useEffect, useCallback } from 'react';
import {
  initializeLocationService,
  startLocationTracking,
  stopLocationTracking,
  getCurrentLocation,
  getCachedLocation,
  addLocationListener,
  distanceTo,
  isWithinRadiusOf,
  reverseGeocode,
  getGeofenceStatus,
} from '../services/locationService';

const useLocation = (options = {}) => {
  const {
    autoStart = true,
    trackingEnabled = true,
  } = options;

  const [location, setLocation] = useState(null);
  const [address, setAddress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isTracking, setIsTracking] = useState(false);
  const [isCached, setIsCached] = useState(false);
  const [geofenceStatus, setGeofenceStatus] = useState(null);

  useEffect(() => {
    let mounted = true;
    let unsubscribe = null;

    const init = async () => {
      try {
        setLoading(true);
        
        // Initialize location services
        const result = await initializeLocationService();
        
        if (!mounted) return;

        if (result.success) {
          setLocation(result.location);
          setIsCached(false);
        } else {
          // Try cached location
          const cached = await getCachedLocation();
          if (cached) {
            setLocation(cached);
            setIsCached(true);
          }
          setError(result.error);
        }

        // Start tracking if enabled
        if (trackingEnabled && autoStart) {
          await startLocationTracking();
          setIsTracking(true);
        }

        // Listen for location updates
        unsubscribe = addLocationListener((newLocation, fromCache) => {
          if (mounted) {
            setLocation(newLocation);
            setIsCached(fromCache);
          }
        });

      } catch (err) {
        if (mounted) {
          setError(err.message);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    init();

    return () => {
      mounted = false;
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [autoStart, trackingEnabled]);

  // Get reverse geocoded address when location changes
  useEffect(() => {
    const getAddress = async () => {
      if (location && !isCached) {
        const addr = await reverseGeocode(location.latitude, location.longitude);
        setAddress(addr);
      }
    };
    getAddress();
  }, [location, isCached]);

  // Update geofence status
  useEffect(() => {
    setGeofenceStatus(getGeofenceStatus());
  }, [location]);

  const startTracking = useCallback(async () => {
    const result = await startLocationTracking();
    if (result.success) {
      setIsTracking(true);
    }
    return result;
  }, []);

  const stopTracking = useCallback(() => {
    stopLocationTracking();
    setIsTracking(false);
  }, []);

  const refreshLocation = useCallback(async () => {
    setLoading(true);
    try {
      const current = await getCurrentLocation(true);
      setLocation(current);
      setIsCached(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const getDistanceTo = useCallback((lat, lon) => {
    return distanceTo(lat, lon);
  }, [location]);

  const isWithinRadius = useCallback((lat, lon, radius) => {
    return isWithinRadiusOf(lat, lon, radius);
  }, [location]);

  return {
    location,
    address,
    loading,
    error,
    isTracking,
    isCached,
    geofenceStatus,
    startTracking,
    stopTracking,
    refreshLocation,
    getDistanceTo,
    isWithinRadius,
  };
};

export default useLocation;

