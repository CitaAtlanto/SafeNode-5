/**
 * SWARMNODE Pulsing Marker Component
 * Animated marker for user location and critical points
 */

import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { Marker } from 'react-native-maps';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import Colors from '../utils/colors';

const PulsingMarker = ({
  coordinate,
  size = 20,
  color = Colors.accent,
  pulseColor,
  innerColor = '#FFFFFF',
  pulseSize = 3,
  pulseDuration = 1500,
  onPress,
  anchor = { x: 0.5, y: 0.5 },
  zIndex = 999,
}) => {
  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.6);

  useEffect(() => {
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(pulseSize, { duration: pulseDuration, easing: Easing.out(Easing.ease) }),
        withTiming(1, { duration: 0 })
      ),
      -1,
      false
    );

    pulseOpacity.value = withRepeat(
      withSequence(
        withTiming(0, { duration: pulseDuration, easing: Easing.out(Easing.ease) }),
        withTiming(0.6, { duration: 0 })
      ),
      -1,
      false
    );
  }, [pulseSize, pulseDuration]);

  const animatedPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: pulseOpacity.value,
  }));

  const actualPulseColor = pulseColor || color;
  const containerSize = size * pulseSize * 2;

  return (
    <Marker
      coordinate={coordinate}
      onPress={onPress}
      anchor={anchor}
      zIndex={zIndex}
      tracksViewChanges={false}
    >
      <View style={[styles.container, { 
        width: containerSize, 
        height: containerSize,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'visible',
      }]}>
        {/* Pulse ring */}
        <Animated.View
          style={[
            styles.pulse,
            {
              position: 'absolute',
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: actualPulseColor,
            },
            animatedPulseStyle,
          ]}
        />
        
        {/* Main dot */}
        <View
          style={[
            styles.dot,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: color,
              position: 'absolute',
            },
          ]}
        >
          <View
            style={[
              styles.innerDot,
              {
                width: size * 0.5,
                height: size * 0.5,
                borderRadius: size * 0.25,
                backgroundColor: innerColor,
              },
            ]}
          />
        </View>
      </View>
    </Marker>
  );
};

// Specialized component for user location
export const UserLocationMarker = ({ coordinate, accuracy, heading }) => {
  if (!coordinate || !coordinate.latitude || !coordinate.longitude) {
    return null;
  }
  
  return (
    <PulsingMarker
      coordinate={coordinate}
      size={20}
      color="#FF0000"
      pulseColor="rgba(255, 0, 0, 0.5)"
      innerColor="#FFFFFF"
      pulseSize={3}
      pulseDuration={1500}
      zIndex={1000}
    />
  );
};

// Specialized component for critical alerts on map
export const CriticalAlertMarker = ({ coordinate, onPress }) => {
  return (
    <PulsingMarker
      coordinate={coordinate}
      size={24}
      color={Colors.danger}
      pulseColor="rgba(255, 0, 0, 0.4)"
      innerColor="#FFFFFF"
      pulseSize={3}
      pulseDuration={800}
      onPress={onPress}
    />
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'visible',
  },
  pulse: {
    position: 'absolute',
    overflow: 'visible',
  },
  dot: {
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 8,
    overflow: 'visible',
  },
  innerDot: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 2,
  },
  accuracyCircle: {
    position: 'absolute',
  },
});

export default PulsingMarker;

