/**
 * SWARMNODE Map Marker Component
 * Custom marker component with type-based styling
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Marker } from 'react-native-maps';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import Colors from '../utils/colors';
import { MARKER_TYPES, MARKER_STATUS } from '../utils/constants';
import { getMarkerIcon } from '../utils/helpers';

const MapMarker = ({
  marker,
  onPress,
  showLabel = true,
  animated = false,
  size = 'normal',
}) => {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  // Pulse animation for alerts
  React.useEffect(() => {
    if (animated && marker.type === MARKER_TYPES.HAZARD) {
      scale.value = withRepeat(
        withSequence(
          withTiming(1.2, { duration: 500 }),
          withTiming(1, { duration: 500 })
        ),
        -1,
        true
      );
      opacity.value = withRepeat(
        withSequence(
          withTiming(0.6, { duration: 500 }),
          withTiming(1, { duration: 500 })
        ),
        -1,
        true
      );
    }
  }, [animated, marker.type]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const getMarkerColor = () => {
    switch (marker.type) {
      case MARKER_TYPES.MEDICAL:
        return Colors.mapMarkerMedical;
      case MARKER_TYPES.SHELTER:
        return Colors.mapMarkerShelter;
      case MARKER_TYPES.HAZARD:
        return Colors.mapMarkerHazard;
      case MARKER_TYPES.WARNING:
        return Colors.mapMarkerWarning;
      case MARKER_TYPES.FOOD:
        return '#FFA500';
      case MARKER_TYPES.WATER:
        return '#00BFFF';
      case MARKER_TYPES.POWER:
        return '#FFD700';
      case MARKER_TYPES.COMMUNICATION:
        return '#9932CC';
      case MARKER_TYPES.EVACUATION:
        return '#FF1493';
      case MARKER_TYPES.AUTHORITY:
        return Colors.mapMarkerAuthority;
      case MARKER_TYPES.USER_REPORT:
        return '#808080';
      default:
        return Colors.accent;
    }
  };

  const getSize = () => {
    switch (size) {
      case 'small':
        return 28;
      case 'large':
        return 48;
      default:
        return 38;
    }
  };

  const isDisabled = marker.status === MARKER_STATUS.DISABLED;
  const markerSize = getSize();
  const color = isDisabled ? Colors.disabled : getMarkerColor();

  // Calculate container size with padding to prevent clipping
  const containerSize = markerSize + 8; // 4px padding on each side
  
  const markerContent = (
    <View style={[styles.container, {
      width: containerSize,
      height: containerSize,
      overflow: 'visible', // Ensure marker is not clipped
      alignItems: 'center',
      justifyContent: 'center',
    }]}>
      <View
        style={[
          styles.marker,
          {
            backgroundColor: color,
            width: markerSize,
            height: markerSize,
            borderRadius: markerSize / 2,
            overflow: 'hidden', // Keep 'hidden' for the circle itself to maintain shape
          },
        ]}
      >
        <Text 
          style={[
            styles.icon, 
            { 
              fontSize: Math.round(markerSize * 0.4), // Standard icon size
            }
          ]}
        >
          {getMarkerIcon(marker.type)}
        </Text>
        
        {/* Disabled X overlay */}
        {isDisabled && (
          <View style={styles.disabledOverlay}>
            <Text style={[styles.disabledX, { fontSize: markerSize * 0.6 }]}>✕</Text>
          </View>
        )}
      </View>
      
      {/* Label */}
      {showLabel && marker.title && (
        <View style={styles.labelContainer}>
          <Text style={styles.label} numberOfLines={1}>
            {marker.title}
          </Text>
        </View>
      )}
    </View>
  );

  // Validate coordinates
  if (!marker.latitude || !marker.longitude || 
      typeof marker.latitude !== 'number' || typeof marker.longitude !== 'number' ||
      isNaN(marker.latitude) || isNaN(marker.longitude)) {
    if (__DEV__) {
      console.warn('[MapMarker] Invalid coordinates for marker:', marker.id, {
        latitude: marker.latitude,
        longitude: marker.longitude,
        latType: typeof marker.latitude,
        lngType: typeof marker.longitude,
        title: marker.title,
        status: marker.status,
      });
    }
    return null;
  }
  
  // Additional debug logging
  if (__DEV__) {
    console.log('[MapMarker] Rendering marker:', {
      id: marker.id,
      title: marker.title,
      latitude: marker.latitude,
      longitude: marker.longitude,
      status: marker.status,
      type: marker.type,
    });
  }

  return (
    <Marker
      coordinate={{
        latitude: marker.latitude,
        longitude: marker.longitude,
      }}
      onPress={() => onPress?.(marker)}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={true} // Set to true to ensure markers render correctly
      zIndex={marker.status === MARKER_STATUS.DISABLED ? 1 : 100}
      title={marker.title}
      description={marker.description}
    >
      <View style={{ overflow: 'visible', alignItems: 'center', justifyContent: 'center' }}>
        {animated ? (
          <Animated.View 
            style={[
              animatedStyle,
              { overflow: 'visible' }
            ]}
          >
            {markerContent}
          </Animated.View>
        ) : (
          markerContent
        )}
      </View>
    </Marker>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  marker: {
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    overflow: 'hidden', // Keep 'hidden' to maintain circular shape
    aspectRatio: 1,
  },
  icon: {
    textAlign: 'center',
    includeFontPadding: false,
    textAlignVertical: 'center',
    lineHeight: undefined,
  },
  disabledOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 999,
  },
  disabledX: {
    color: '#FF0000',
    fontWeight: 'bold',
  },
  labelContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
    maxWidth: 120,
  },
  label: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
});

export default MapMarker;

