/**
 * SWARMNODE Simple Affected Area Circle Component
 * Renders concentric circles for disaster zones using native Animated API
 * No reanimated dependency - works reliably
 */

import React, { useEffect, useRef } from 'react';
import { Circle } from 'react-native-maps';
import { Animated } from 'react-native';

const SimpleAffectedAreaCircle = ({
  center,
  epicenterRadius = 500, // meters
  innerRadius = 1000,    // meters (light red)
  middleRadius = 2000,   // meters (orange)
  outerRadius = 5000,    // meters (yellow)
  animated = true,
}) => {
  const pulseAnim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    if (animated) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.6,
            duration: 1500,
            useNativeDriver: false, // fillColor doesn't support native driver
          }),
          Animated.timing(pulseAnim, {
            toValue: 0.3,
            duration: 1500,
            useNativeDriver: false,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [animated]);

  const epicenterOpacity = animated ? pulseAnim : 0.4;

  return (
    <>
      {/* Outer Zone - Yellow (lightest danger) */}
      <Circle
        center={center}
        radius={outerRadius}
        fillColor="rgba(255, 255, 0, 0.15)"
        strokeColor="rgba(255, 255, 0, 0.4)"
        strokeWidth={2}
        zIndex={1}
      />

      {/* Middle Zone - Orange (moderate danger) */}
      <Circle
        center={center}
        radius={middleRadius}
        fillColor="rgba(255, 165, 0, 0.25)"
        strokeColor="rgba(255, 165, 0, 0.5)"
        strokeWidth={2}
        zIndex={2}
      />

      {/* Inner Zone - Light Red (high danger) */}
      <Circle
        center={center}
        radius={innerRadius}
        fillColor="rgba(255, 100, 100, 0.3)"
        strokeColor="rgba(255, 100, 100, 0.6)"
        strokeWidth={2}
        zIndex={3}
      />

      {/* Epicenter - Red (critical danger) */}
      <Circle
        center={center}
        radius={epicenterRadius}
        fillColor="rgba(255, 0, 0, 0.4)"
        strokeColor="rgba(255, 0, 0, 0.8)"
        strokeWidth={3}
        zIndex={4}
      />
    </>
  );
};

export default SimpleAffectedAreaCircle;

