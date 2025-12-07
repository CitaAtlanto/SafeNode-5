/**
 * SWARMNODE Offline Map Screen
 * Cached map view for offline mode with mesh network updates
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import MapView, { PROVIDER_GOOGLE } from 'react-native-maps';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useMapData } from '../context/MapDataContext';
import { useNetwork } from '../context/NetworkContext';
import useLocation from '../hooks/useLocation';
import { MapMarker, AffectedAreaCircle, NetworkStatusBanner, UserLocationMarker, UserHeader } from '../components';
import { cacheRegionTiles, getCachedTileInfo, clearCachedTiles } from '../services/offlineStorage';
import Colors from '../utils/colors';
import { MAP_CONFIG, MARKER_TYPES } from '../utils/constants';
import { formatDistance } from '../utils/helpers';

const OfflineMapScreen = ({ navigation }) => {
  const mapRef = useRef(null);
  const { 
    markers, 
    affectedAreas,
    cachedRegion,
    getCachedData,
  } = useMapData();
  
  const { isOnline, meshPeerCount, meshMessages, networkStatus } = useNetwork();
  const { location } = useLocation();
  
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [cachedTileInfo, setCachedTileInfo] = useState(null);
  const [showMeshUpdates, setShowMeshUpdates] = useState(true);

  // Load cached tile info on mount
  useEffect(() => {
    loadCachedTileInfo();
  }, []);

  const loadCachedTileInfo = async () => {
    const info = await getCachedTileInfo();
    setCachedTileInfo(info);
  };

  // Download tiles for current region
  const downloadTilesForRegion = async () => {
    if (!location) {
      Alert.alert('Error', 'Unable to determine your location');
      return;
    }

    Alert.alert(
      'Download Map Tiles',
      'This will download map tiles for offline use. This may use mobile data.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Download',
          onPress: async () => {
            setIsDownloading(true);
            setDownloadProgress(0);

            try {
              const region = {
                latitude: location.latitude,
                longitude: location.longitude,
                latitudeDelta: 0.1,
                longitudeDelta: 0.1,
              };

              await cacheRegionTiles(
                region,
                [14, 15, 16],
                (progress) => setDownloadProgress(progress)
              );

              await loadCachedTileInfo();
              Alert.alert('Success', 'Map tiles downloaded successfully');
            } catch (error) {
              Alert.alert('Error', 'Failed to download map tiles');
            } finally {
              setIsDownloading(false);
            }
          },
        },
      ]
    );
  };

  // Clear cached tiles
  const handleClearCache = () => {
    Alert.alert(
      'Clear Cache',
      'Are you sure you want to delete all cached map tiles?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            await clearCachedTiles();
            setCachedTileInfo(null);
            Alert.alert('Success', 'Cache cleared');
          },
        },
      ]
    );
  };

  // Center map on user
  const centerOnUser = useCallback(() => {
    if (location && mapRef.current) {
      mapRef.current.animateToRegion({
        latitude: location.latitude,
        longitude: location.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      }, 500);
    }
  }, [location]);

  // Get marker updates from mesh messages
  const meshMarkerUpdates = meshMessages
    .filter(m => m.type === 'marker_update' || m.type === 'marker')
    .map(m => m.payload || m.data)
    .filter(Boolean);

  const allMarkers = showMeshUpdates
    ? [...markers, ...meshMarkerUpdates]
    : markers;

  return (
    <View style={styles.container}>
      {/* User Header */}
      <UserHeader />
      
      {/* Network Status Banner */}
      <NetworkStatusBanner />

      {/* Info Banner */}
      <View style={styles.infoBanner}>
        <Text style={styles.infoBannerIcon}>📡</Text>
        <View style={styles.infoBannerText}>
          <Text style={styles.infoBannerTitle}>Offline Map Mode</Text>
          <Text style={styles.infoBannerSubtitle}>
            {meshPeerCount > 0
              ? `Connected to ${meshPeerCount} peer${meshPeerCount !== 1 ? 's' : ''} via mesh`
              : 'Searching for nearby devices...'}
          </Text>
        </View>
      </View>

      {/* Map */}
      <Animated.View entering={FadeIn.duration(500)} style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          style={styles.map}
          provider={PROVIDER_GOOGLE}
          initialRegion={cachedRegion || MAP_CONFIG.initialRegion}
          showsUserLocation={false}
          mapType="standard"
        >
          {/* User Location */}
          {location && location.latitude && location.longitude && (
            <UserLocationMarker
              coordinate={{
                latitude: location.latitude,
                longitude: location.longitude,
              }}
            />
          )}

          {/* Affected Areas */}
          {affectedAreas.map((area) => (
            <AffectedAreaCircle
              key={area.id}
              center={{ latitude: area.latitude, longitude: area.longitude }}
              animated={false}
            />
          ))}

          {/* Markers */}
          {allMarkers.map((marker, index) => (
            <MapMarker
              key={marker.id || `mesh-${index}`}
              marker={marker}
              onPress={() => {}}
              showLabel={true}
            />
          ))}
        </MapView>

        {/* Mesh Updates Indicator */}
        {meshMarkerUpdates.length > 0 && (
          <Animated.View
            entering={FadeIn}
            style={styles.meshUpdateBadge}
          >
            <Text style={styles.meshUpdateText}>
              📡 {meshMarkerUpdates.length} mesh update{meshMarkerUpdates.length !== 1 ? 's' : ''}
            </Text>
          </Animated.View>
        )}
      </Animated.View>

      {/* Controls */}
      <View style={styles.controls}>
        <TouchableOpacity style={styles.controlButton} onPress={centerOnUser}>
          <Text style={styles.controlIcon}>📍</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.controlButton, showMeshUpdates && styles.controlButtonActive]}
          onPress={() => setShowMeshUpdates(!showMeshUpdates)}
        >
          <Text style={styles.controlIcon}>📡</Text>
        </TouchableOpacity>
      </View>

      {/* Download/Cache Panel */}
      <View style={styles.cachePanel}>
        <View style={styles.cachePanelHeader}>
          <Text style={styles.cachePanelTitle}>📦 Offline Data</Text>
          {cachedTileInfo && (
            <TouchableOpacity onPress={handleClearCache}>
              <Text style={styles.clearButton}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>

        {cachedTileInfo ? (
          <View style={styles.cacheInfo}>
            <Text style={styles.cacheInfoText}>
              ✓ {cachedTileInfo.tiles?.length || 0} tiles cached
            </Text>
            <Text style={styles.cacheInfoTime}>
              Last updated: {new Date(cachedTileInfo.timestamp).toLocaleDateString()}
            </Text>
          </View>
        ) : (
          <Text style={styles.noCacheText}>No tiles cached for offline use</Text>
        )}

        <TouchableOpacity
          style={[styles.downloadButton, isDownloading && styles.downloadButtonDisabled]}
          onPress={downloadTilesForRegion}
          disabled={isDownloading}
        >
          {isDownloading ? (
            <View style={styles.downloadingContainer}>
              <ActivityIndicator color={Colors.textDark} size="small" />
              <Text style={styles.downloadButtonText}>
                Downloading... {Math.round(downloadProgress * 100)}%
              </Text>
            </View>
          ) : (
            <Text style={styles.downloadButtonText}>
              {cachedTileInfo ? 'Update Offline Map' : 'Download for Offline Use'}
            </Text>
          )}
        </TouchableOpacity>

        {/* Mesh Stats */}
        <View style={styles.meshStats}>
          <View style={styles.meshStatItem}>
            <Text style={styles.meshStatValue}>{meshPeerCount}</Text>
            <Text style={styles.meshStatLabel}>Peers</Text>
          </View>
          <View style={styles.meshStatItem}>
            <Text style={styles.meshStatValue}>{markers.length}</Text>
            <Text style={styles.meshStatLabel}>Markers</Text>
          </View>
          <View style={styles.meshStatItem}>
            <Text style={styles.meshStatValue}>{meshMessages.length}</Text>
            <Text style={styles.meshStatLabel}>Messages</Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.backgroundCard,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  infoBannerIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  infoBannerText: {
    flex: 1,
  },
  infoBannerTitle: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  infoBannerSubtitle: {
    color: Colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  mapContainer: {
    flex: 1,
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  meshUpdateBadge: {
    position: 'absolute',
    top: 16,
    left: 16,
    backgroundColor: Colors.warning,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  meshUpdateText: {
    color: Colors.textDark,
    fontSize: 12,
    fontWeight: '600',
  },
  controls: {
    position: 'absolute',
    right: 16,
    top: 180,
    gap: 12,
  },
  controlButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.backgroundCard,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  controlButtonActive: {
    backgroundColor: Colors.warning,
    borderColor: Colors.warning,
  },
  controlIcon: {
    fontSize: 20,
  },
  cachePanel: {
    backgroundColor: Colors.backgroundCard,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  cachePanelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cachePanelTitle: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  clearButton: {
    color: Colors.danger,
    fontSize: 14,
  },
  cacheInfo: {
    marginBottom: 12,
  },
  cacheInfoText: {
    color: Colors.safe,
    fontSize: 14,
  },
  cacheInfoTime: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  noCacheText: {
    color: Colors.textMuted,
    fontSize: 14,
    marginBottom: 12,
  },
  downloadButton: {
    backgroundColor: Colors.accent,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  downloadButtonDisabled: {
    opacity: 0.7,
  },
  downloadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  downloadButtonText: {
    color: Colors.textDark,
    fontSize: 15,
    fontWeight: '600',
    marginLeft: 8,
  },
  meshStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  meshStatItem: {
    alignItems: 'center',
  },
  meshStatValue: {
    color: Colors.textPrimary,
    fontSize: 20,
    fontWeight: 'bold',
  },
  meshStatLabel: {
    color: Colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
});

export default OfflineMapScreen;

