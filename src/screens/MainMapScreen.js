/**
 * SWARMNODE Main Map Screen
 * Live map with real-time updates, markers, and affected areas
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  TextInput,
  Alert,
  Dimensions,
} from 'react-native';
import MapView, { Circle, Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import Animated, { FadeIn, FadeOut, SlideInDown } from 'react-native-reanimated';
import { useMapData } from '../context/MapDataContext';
import { useNetwork } from '../context/NetworkContext';
import { useAuth } from '../context/AuthContext';
import useLocation from '../hooks/useLocation';
import { MapMarker, NetworkStatusBanner, UserHeader } from '../components';
import SimpleLocationMarker from '../components/SimpleLocationMarker';
import SimpleAffectedAreaCircle from '../components/SimpleAffectedAreaCircle';
import Colors from '../utils/colors';
import { MAP_CONFIG, MARKER_TYPES, MARKER_STATUS } from '../utils/constants';
import { getMarkerIcon, formatDistance } from '../utils/helpers';

const { width, height } = Dimensions.get('window');

const MainMapScreen = ({ navigation }) => {
  const mapRef = useRef(null);
  const { 
    markers, 
    affectedAreas, 
    loading, 
    lastUpdate,
    selectedMarker,
    setSelectedMarker,
    addMarker,
    reportProblem,
    getAffectedAreaCircles,
    region,
    setRegion,
  } = useMapData();
  
  const { isOnline, networkStatus } = useNetwork();
  const { isAuthority, isAdmin, user } = useAuth();
  const { location, isTracking, getDistanceTo } = useLocation();
  
  // Debug location and marker rendering
  useEffect(() => {
    if (__DEV__) {
      const hasValidLocation = location && location.latitude && location.longitude;
      console.log('[MainMapScreen] Location:', location ? {
        latitude: location.latitude,
        longitude: location.longitude,
        hasCoords: !!(location.latitude && location.longitude),
        willRenderMarker: hasValidLocation
      } : 'null');
      
      if (hasValidLocation) {
        console.log('[MainMapScreen] UserLocationMarker should be visible at:', {
          lat: location.latitude,
          lng: location.longitude
        });
      }
    }
  }, [location]);
  
  const [showFilters, setShowFilters] = useState(false);
  const [activeFilters, setActiveFilters] = useState([]);
  const [showMarkerDetail, setShowMarkerDetail] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportLocation, setReportLocation] = useState(null);
  const [reportData, setReportData] = useState({ title: '', description: '', type: MARKER_TYPES.USER_REPORT });
  const [mapReady, setMapReady] = useState(false);

  // Filter markers based on active filters
  const filteredMarkers = activeFilters.length > 0
    ? markers.filter(m => activeFilters.includes(m.type))
    : markers;

  // Debug markers
  useEffect(() => {
    if (__DEV__) {
      const validMarkers = filteredMarkers.filter(marker => 
        marker && marker.latitude && marker.longitude && 
        typeof marker.latitude === 'number' && typeof marker.longitude === 'number' &&
        !isNaN(marker.latitude) && !isNaN(marker.longitude)
      );
      console.log('[MainMapScreen] Markers:', {
        total: markers.length,
        filtered: filteredMarkers.length,
        validForRendering: validMarkers.length,
        activeFilters: activeFilters.length,
        markers: markers.map(m => ({
          id: m.id,
          title: m.title,
          lat: m.latitude,
          lng: m.longitude,
          status: m.status,
          type: m.type,
          hasValidCoords: !!(m.latitude && m.longitude && typeof m.latitude === 'number' && typeof m.longitude === 'number')
        }))
      });
    }
  }, [markers, filteredMarkers, activeFilters]);

  // Center map on user location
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

  // Handle marker press
  const handleMarkerPress = useCallback((marker) => {
    setSelectedMarker(marker);
    setShowMarkerDetail(true);
  }, [setSelectedMarker]);

  // Handle map press for Admin/Authority (single press) or long press for regular users
  const handleMapPress = useCallback((event) => {
    // For Admin and Authority, allow single press to report issue
    if (isAdmin || isAuthority) {
      const { coordinate } = event.nativeEvent;
      setReportLocation(coordinate);
      setShowReportModal(true);
    }
  }, [isAdmin, isAuthority]);

  // Handle long press for reporting (regular users)
  const handleMapLongPress = useCallback((event) => {
    // For regular users, use long press
    if (!isAdmin && !isAuthority) {
    const { coordinate } = event.nativeEvent;
    setReportLocation(coordinate);
    setShowReportModal(true);
    }
  }, [isAdmin, isAuthority]);

  // Submit report
  const handleSubmitReport = async () => {
    if (!reportData.title || !reportLocation) {
      Alert.alert('Error', 'Please provide a title for your report');
      return;
    }

    // For Admin and Authority, create a marker directly on the map that's visible to everyone
    if (isAdmin || isAuthority) {
      const markerData = {
        title: reportData.title,
        description: reportData.description || '',
        type: MARKER_TYPES.USER_REPORT,
        latitude: reportLocation.latitude,
        longitude: reportLocation.longitude,
        status: MARKER_STATUS.ACTIVE,
        created_by: user?.id,
      };

      const result = await addMarker(markerData);
      
      if (result.success && result.marker) {
        // Center map on the newly created marker
        if (mapRef.current && result.marker.latitude && result.marker.longitude) {
          mapRef.current.animateToRegion({
            latitude: result.marker.latitude,
            longitude: result.marker.longitude,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
          }, 500);
        }
        Alert.alert('Success', 'Issue reported and added to map!');
        setShowReportModal(false);
        setReportData({ title: '', description: '', type: MARKER_TYPES.USER_REPORT });
        setReportLocation(null);
      } else {
        Alert.alert('Error', result.error || 'Failed to submit report');
      }
    } else {
      // For regular users, use the normal report flow
    const report = {
      ...reportData,
      latitude: reportLocation.latitude,
      longitude: reportLocation.longitude,
      reporterId: user?.id,
      type: MARKER_TYPES.USER_REPORT,
    };

    console.log('[MainMapScreen] Submitting report:', report);
    const result = await reportProblem(report);
    console.log('[MainMapScreen] Report result:', result);
    
    if (result.success) {
      Alert.alert('Success', 'Your report has been submitted');
      setShowReportModal(false);
      setReportData({ title: '', description: '', type: MARKER_TYPES.USER_REPORT });
      setReportLocation(null);
    } else {
      console.error('[MainMapScreen] Report error:', result.error);
      Alert.alert('Error', result.error || 'Failed to submit report');
      }
    }
  };

  // Toggle filter
  const toggleFilter = (type) => {
    setActiveFilters(current =>
      current.includes(type)
        ? current.filter(t => t !== type)
        : [...current, type]
    );
  };

  // Filter options
  const filterOptions = [
    { type: MARKER_TYPES.MEDICAL, icon: '🏥', label: 'Medical' },
    { type: MARKER_TYPES.SHELTER, icon: '🏠', label: 'Shelters' },
    { type: MARKER_TYPES.HAZARD, icon: '⚠️', label: 'Hazards' },
    { type: MARKER_TYPES.FOOD, icon: '🍞', label: 'Food' },
    { type: MARKER_TYPES.WATER, icon: '💧', label: 'Water' },
  ];

  return (
    <View style={styles.container}>
      {/* User Header */}
      <UserHeader />
      
      {/* Network Status Banner */}
      <NetworkStatusBanner />

      {/* Map */}
      <Animated.View 
        entering={FadeIn.duration(500)} 
        style={styles.mapContainer}
      >
        <MapView
          ref={mapRef}
          style={styles.map}
          provider={PROVIDER_GOOGLE}
          initialRegion={MAP_CONFIG.initialRegion}
          showsUserLocation={false}
          showsCompass={true}
          showsScale={true}
          onMapReady={() => setMapReady(true)}
          onRegionChangeComplete={setRegion}
          onPress={handleMapPress}
          onLongPress={handleMapLongPress}
        >
          {/* User Location Marker - Red pulsing marker */}
          {location && location.latitude && location.longitude && (
            <SimpleLocationMarker
              coordinate={{
                latitude: location.latitude,
                longitude: location.longitude,
              }}
            />
          )}

          {/* Affected Areas - Disaster Zones */}
          {affectedAreas.map((area) => (
            <SimpleAffectedAreaCircle
              key={area.id}
              center={{ latitude: area.latitude, longitude: area.longitude }}
              epicenterRadius={area.epicenterRadius || 500}
              innerRadius={area.innerRadius || 1000}
              middleRadius={area.middleRadius || 2000}
              outerRadius={area.outerRadius || 5000}
              animated={area.severity === 'critical'}
            />
          ))}

          {/* Markers */}
          {filteredMarkers
            .filter(marker => {
              const isValid = marker && 
                marker.latitude && 
                marker.longitude && 
                typeof marker.latitude === 'number' && 
                typeof marker.longitude === 'number' &&
                !isNaN(marker.latitude) && 
                !isNaN(marker.longitude) &&
                (marker.status === 'active' || marker.status === 'verified'); // Only show active/verified markers
              
              if (!isValid && __DEV__ && marker) {
                console.warn('[MainMapScreen] Filtered out marker:', {
                  id: marker.id,
                  title: marker.title,
                  latitude: marker.latitude,
                  longitude: marker.longitude,
                  status: marker.status,
                  reason: !marker.latitude || !marker.longitude ? 'missing coords' : 
                          marker.status !== 'active' && marker.status !== 'verified' ? 'wrong status' : 'unknown'
                });
              }
              
              return isValid;
            })
            .map((marker) => {
              if (__DEV__) {
                console.log('[MainMapScreen] Rendering marker on map:', {
                  id: marker.id,
                  title: marker.title,
                  lat: marker.latitude,
                  lng: marker.longitude,
                });
              }
              return (
                <MapMarker
                  key={marker.id}
                  marker={marker}
                  onPress={handleMarkerPress}
                  animated={marker.type === MARKER_TYPES.HAZARD}
                />
              );
            })}

          {/* Report location preview - Blue circle for Admin */}
          {reportLocation && (
            <Circle
              center={reportLocation}
              radius={isAdmin ? 100 : 50}
              fillColor={isAdmin ? "rgba(0, 122, 255, 0.4)" : "rgba(0, 191, 255, 0.3)"}
              strokeColor={isAdmin ? "#007AFF" : Colors.accent}
              strokeWidth={isAdmin ? 3 : 2}
            />
          )}
        </MapView>

        {/* Loading Overlay */}
        {loading && (
          <View style={styles.loadingOverlay}>
            <Text style={styles.loadingText}>Loading map data...</Text>
          </View>
        )}
      </Animated.View>

      {/* Controls */}
      <View style={styles.controls}>
        {/* Center on user button */}
        <TouchableOpacity
          style={styles.controlButton}
          onPress={centerOnUser}
        >
          <Text style={styles.controlIcon}>📍</Text>
        </TouchableOpacity>

        {/* Filter button */}
        <TouchableOpacity
          style={[styles.controlButton, showFilters && styles.controlButtonActive]}
          onPress={() => setShowFilters(!showFilters)}
        >
          <Text style={styles.controlIcon}>🔍</Text>
        </TouchableOpacity>

        {/* Refresh button */}
        <TouchableOpacity
          style={styles.controlButton}
          onPress={() => {}}
        >
          <Text style={styles.controlIcon}>🔄</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Panel */}
      {showFilters && (
        <Animated.View
          entering={SlideInDown.duration(300)}
          exiting={FadeOut.duration(200)}
          style={styles.filterPanel}
        >
          <Text style={styles.filterTitle}>Filter Markers</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {filterOptions.map((filter) => (
              <TouchableOpacity
                key={filter.type}
                style={[
                  styles.filterChip,
                  activeFilters.includes(filter.type) && styles.filterChipActive,
                ]}
                onPress={() => toggleFilter(filter.type)}
              >
                <Text style={styles.filterIcon}>{filter.icon}</Text>
                <Text style={styles.filterLabel}>{filter.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </Animated.View>
      )}

      {/* Last Update */}
      {lastUpdate && (
        <View style={styles.lastUpdate}>
          <Text style={styles.lastUpdateText}>
            {isOnline ? '🟢' : '🟠'} Last update: {new Date(lastUpdate).toLocaleTimeString()}
          </Text>
        </View>
      )}

      {/* Marker Detail Modal */}
      <Modal
        visible={showMarkerDetail && selectedMarker !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMarkerDetail(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowMarkerDetail(false)}
        >
          <View style={styles.markerDetailModal}>
            {selectedMarker && (
              <>
                <View style={styles.markerDetailHeader}>
                  <Text style={styles.markerDetailIcon}>
                    {getMarkerIcon(selectedMarker.type)}
                  </Text>
                  <View style={styles.markerDetailTitleContainer}>
                    <Text style={styles.markerDetailTitle}>
                      {selectedMarker.title}
                    </Text>
                    {selectedMarker.status === MARKER_STATUS.DISABLED && (
                      <View style={styles.disabledBadge}>
                        <Text style={styles.disabledBadgeText}>CLOSED</Text>
                      </View>
                    )}
                  </View>
                </View>
                
                <Text style={styles.markerDetailDescription}>
                  {selectedMarker.description}
                </Text>
                
                {location && (
                  <Text style={styles.markerDetailDistance}>
                    📏 {formatDistance(getDistanceTo(selectedMarker.latitude, selectedMarker.longitude))} away
                  </Text>
                )}
                
                <View style={styles.markerDetailActions}>
                  <TouchableOpacity
                    style={styles.markerDetailButton}
                    onPress={() => {
                      setShowMarkerDetail(false);
                      mapRef.current?.animateToRegion({
                        latitude: selectedMarker.latitude,
                        longitude: selectedMarker.longitude,
                        latitudeDelta: 0.005,
                        longitudeDelta: 0.005,
                      }, 500);
                    }}
                  >
                    <Text style={styles.markerDetailButtonText}>Navigate</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Report Modal */}
      <Modal
        visible={showReportModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowReportModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowReportModal(false)}
        >
          <View style={styles.reportModal}>
            <Text style={styles.reportTitle}>📍 Report an Issue</Text>
            <Text style={styles.reportSubtitle}>
              {isAdmin 
                ? "This issue will appear on the map for everyone"
                : "Help authorities by reporting problems in your area"}
            </Text>
            
            <TextInput
              style={styles.reportInput}
              placeholder="Title (e.g., Flooded road)"
              placeholderTextColor={Colors.textMuted}
              value={reportData.title}
              onChangeText={(text) => setReportData({ ...reportData, title: text })}
            />
            
            <TextInput
              style={[styles.reportInput, styles.reportTextArea]}
              placeholder="Description (optional)"
              placeholderTextColor={Colors.textMuted}
              multiline
              numberOfLines={4}
              value={reportData.description}
              onChangeText={(text) => setReportData({ ...reportData, description: text })}
            />
            
            <View style={styles.reportActions}>
              <TouchableOpacity
                style={styles.reportCancelButton}
                onPress={() => {
                  setShowReportModal(false);
                  setReportLocation(null);
                }}
              >
                <Text style={styles.reportCancelText}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.reportSubmitButton}
                onPress={handleSubmitReport}
              >
                <Text style={styles.reportSubmitText}>Submit Report</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  mapContainer: {
    flex: 1,
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.backgroundOverlay,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: Colors.textPrimary,
    fontSize: 16,
  },
  controls: {
    position: 'absolute',
    right: 16,
    top: 100,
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
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  controlIcon: {
    fontSize: 20,
  },
  filterPanel: {
    position: 'absolute',
    bottom: 100,
    left: 16,
    right: 16,
    backgroundColor: Colors.backgroundCard,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  filterTitle: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.backgroundLight,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  filterIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  filterLabel: {
    color: Colors.textPrimary,
    fontSize: 13,
  },
  lastUpdate: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    backgroundColor: Colors.backgroundCard,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  lastUpdateText: {
    color: Colors.textSecondary,
    fontSize: 11,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.backgroundOverlay,
    justifyContent: 'flex-end',
  },
  markerDetailModal: {
    backgroundColor: Colors.backgroundCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  markerDetailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  markerDetailIcon: {
    fontSize: 40,
    marginRight: 16,
  },
  markerDetailTitleContainer: {
    flex: 1,
  },
  markerDetailTitle: {
    color: Colors.textPrimary,
    fontSize: 20,
    fontWeight: 'bold',
  },
  disabledBadge: {
    backgroundColor: Colors.danger,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  disabledBadgeText: {
    color: Colors.textPrimary,
    fontSize: 10,
    fontWeight: 'bold',
  },
  markerDetailDescription: {
    color: Colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 16,
  },
  markerDetailDistance: {
    color: Colors.textMuted,
    fontSize: 14,
    marginBottom: 20,
  },
  markerDetailActions: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  markerDetailButton: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
  },
  markerDetailButtonText: {
    color: Colors.textDark,
    fontSize: 16,
    fontWeight: '600',
  },
  reportModal: {
    backgroundColor: Colors.backgroundCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  reportTitle: {
    color: Colors.textPrimary,
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  reportSubtitle: {
    color: Colors.textSecondary,
    fontSize: 14,
    marginBottom: 24,
  },
  reportInput: {
    backgroundColor: Colors.backgroundLight,
    borderRadius: 12,
    padding: 16,
    color: Colors.textPrimary,
    fontSize: 15,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  reportTextArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  reportActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  reportCancelButton: {
    flex: 1,
    paddingVertical: 14,
    marginRight: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  reportCancelText: {
    color: Colors.textSecondary,
    fontSize: 16,
  },
  reportSubmitButton: {
    flex: 1,
    backgroundColor: Colors.accent,
    paddingVertical: 14,
    marginLeft: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  reportSubmitText: {
    color: Colors.textDark,
    fontSize: 16,
    fontWeight: '600',
  },
});

export default MainMapScreen;

