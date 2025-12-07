/**
 * SWARMNODE Network Status Component
 * Displays current network status with visual indicators
 */

import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withSequence,
  FadeIn,
  FadeOut,
} from 'react-native-reanimated';
import { useNetwork } from '../context/NetworkContext';
import Colors from '../utils/colors';
import { NETWORK_STATUS } from '../utils/constants';

const NetworkStatus = ({
  compact = false,
  showPeerCount = true,
  onPress,
  style,
}) => {
  const { networkStatus, meshPeerCount, getStatusText, getStatusColor } = useNetwork();
  
  const pulseOpacity = useSharedValue(1);

  // Pulse animation for offline/mesh status
  useEffect(() => {
    if (networkStatus !== NETWORK_STATUS.ONLINE) {
      pulseOpacity.value = withRepeat(
        withSequence(
          withTiming(0.5, { duration: 800 }),
          withTiming(1, { duration: 800 })
        ),
        -1,
        true
      );
    } else {
      pulseOpacity.value = withTiming(1, { duration: 300 });
    }
  }, [networkStatus]);

  const animatedDotStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
  }));

  const statusColor = getStatusColor();
  const statusText = getStatusText();

  const getStatusIcon = () => {
    switch (networkStatus) {
      case NETWORK_STATUS.ONLINE:
        return '🌐';
      case NETWORK_STATUS.MESH:
        return '📡';
      case NETWORK_STATUS.OFFLINE:
        return '📴';
      case NETWORK_STATUS.CONNECTING:
        return '⏳';
      default:
        return '❓';
    }
  };

  const Container = onPress ? TouchableOpacity : View;

  if (compact) {
    return (
      <Container
        onPress={onPress}
        style={[styles.compactContainer, style]}
        activeOpacity={0.7}
      >
        <Animated.View
          style={[
            styles.dot,
            { backgroundColor: statusColor },
            animatedDotStyle,
          ]}
        />
        {showPeerCount && networkStatus === NETWORK_STATUS.MESH && meshPeerCount > 0 && (
          <Text style={styles.peerCountCompact}>{meshPeerCount}</Text>
        )}
      </Container>
    );
  }

  return (
    <Container
      onPress={onPress}
      style={[styles.container, { borderColor: statusColor }, style]}
      activeOpacity={0.7}
    >
      <Animated.View
        style={[
          styles.dot,
          { backgroundColor: statusColor },
          animatedDotStyle,
        ]}
      />
      
      <Text style={styles.icon}>{getStatusIcon()}</Text>
      
      <View style={styles.textContainer}>
        <Text style={[styles.statusText, { color: statusColor }]}>
          {statusText}
        </Text>
        
        {networkStatus === NETWORK_STATUS.MESH && showPeerCount && (
          <Text style={styles.peerCount}>
            {meshPeerCount} peer{meshPeerCount !== 1 ? 's' : ''} connected
          </Text>
        )}
        
        {networkStatus === NETWORK_STATUS.OFFLINE && (
          <Text style={styles.offlineHint}>
            Looking for nearby devices...
          </Text>
        )}
      </View>
    </Container>
  );
};

// Banner version for screen tops
export const NetworkStatusBanner = ({ style }) => {
  const { networkStatus, isOnline, meshPeerCount } = useNetwork();
  
  if (networkStatus === NETWORK_STATUS.ONLINE) {
    return null;
  }

  return (
    <Animated.View
      entering={FadeIn.duration(300)}
      exiting={FadeOut.duration(300)}
      style={[
        styles.banner,
        networkStatus === NETWORK_STATUS.MESH
          ? styles.bannerMesh
          : styles.bannerOffline,
        style,
      ]}
    >
      <Text style={styles.bannerIcon}>
        {networkStatus === NETWORK_STATUS.MESH ? '📡' : '📴'}
      </Text>
      <Text style={styles.bannerText}>
        {networkStatus === NETWORK_STATUS.MESH
          ? `Mesh Mode - ${meshPeerCount} peer${meshPeerCount !== 1 ? 's' : ''}`
          : 'Offline - Data may be limited'}
      </Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.backgroundCard,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  icon: {
    fontSize: 16,
    marginRight: 8,
  },
  textContainer: {
    flex: 1,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
  },
  peerCount: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  peerCountCompact: {
    fontSize: 10,
    color: Colors.textSecondary,
    marginLeft: 2,
  },
  offlineHint: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 1,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  bannerMesh: {
    backgroundColor: 'rgba(255, 102, 0, 0.9)',
  },
  bannerOffline: {
    backgroundColor: 'rgba(255, 0, 0, 0.9)',
  },
  bannerIcon: {
    fontSize: 14,
    marginRight: 8,
  },
  bannerText: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
});

export default NetworkStatus;

