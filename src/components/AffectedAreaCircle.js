/**
 * SWARMNODE Affected Area Circle Component
 * Renders concentric circles for affected areas with animated effects
 */

import React, { useEffect } from 'react';
import { Circle } from 'react-native-maps';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import { ZONE_CIRCLES } from '../utils/constants';

// Create animated Circle component
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const AffectedAreaCircle = ({
  center,
  zones = null, // Custom zone configuration
  animated = true,
  pulseEpicenter = true,
}) => {
  const epicenterOpacity = useSharedValue(0.4);
  const epicenterScale = useSharedValue(1);

  // Pulse animation for epicenter
  useEffect(() => {
    if (animated && pulseEpicenter) {
      epicenterOpacity.value = withRepeat(
        withSequence(
          withTiming(0.6, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.3, { duration: 1000, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    }
  }, [animated, pulseEpicenter]);

  // Use custom zones or defaults
  const zoneConfig = zones || {
    epicenter: ZONE_CIRCLES.epicenter,
    innerZone: ZONE_CIRCLES.innerZone,
    middleZone: ZONE_CIRCLES.middleZone,
    outerZone: ZONE_CIRCLES.outerZone,
  };

  const animatedEpicenterProps = useAnimatedProps(() => ({
    fillColor: `rgba(255, 0, 0, ${epicenterOpacity.value})`,
  }));

  return (
    <>
      {/* Outer Zone - Yellow (lightest) */}
      <Circle
        center={center}
        radius={zoneConfig.outerZone.radius}
        fillColor={zoneConfig.outerZone.fillColor}
        strokeColor={zoneConfig.outerZone.strokeColor}
        strokeWidth={zoneConfig.outerZone.strokeWidth}
        zIndex={1}
      />

      {/* Middle Zone - Yellow (slightly darker) */}
      <Circle
        center={center}
        radius={zoneConfig.middleZone.radius}
        fillColor={zoneConfig.middleZone.fillColor}
        strokeColor={zoneConfig.middleZone.strokeColor}
        strokeWidth={zoneConfig.middleZone.strokeWidth}
        zIndex={2}
      />

      {/* Inner Zone - Orange */}
      <Circle
        center={center}
        radius={zoneConfig.innerZone.radius}
        fillColor={zoneConfig.innerZone.fillColor}
        strokeColor={zoneConfig.innerZone.strokeColor}
        strokeWidth={zoneConfig.innerZone.strokeWidth}
        zIndex={3}
      />

      {/* Epicenter - Red (animated) */}
      {animated && pulseEpicenter ? (
        <AnimatedCircle
          center={center}
          radius={zoneConfig.epicenter.radius}
          animatedProps={animatedEpicenterProps}
          strokeColor={zoneConfig.epicenter.strokeColor}
          strokeWidth={zoneConfig.epicenter.strokeWidth}
          zIndex={4}
        />
      ) : (
        <Circle
          center={center}
          radius={zoneConfig.epicenter.radius}
          fillColor={zoneConfig.epicenter.fillColor}
          strokeColor={zoneConfig.epicenter.strokeColor}
          strokeWidth={zoneConfig.epicenter.strokeWidth}
          zIndex={4}
        />
      )}
    </>
  );
};

// Component for rendering multiple affected areas
export const AffectedAreaList = ({ areas, animated = true }) => {
  return (
    <>
      {areas.map((area) => (
        <AffectedAreaCircle
          key={area.id}
          center={{ latitude: area.latitude, longitude: area.longitude }}
          zones={area.customZones}
          animated={animated}
          pulseEpicenter={area.severity === 'critical'}
        />
      ))}
    </>
  );
};

export default AffectedAreaCircle;

