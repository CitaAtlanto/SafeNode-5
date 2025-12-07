/**
 * SWARMNODE Alert Card Component
 * Displays emergency alerts with severity-based styling
 */

import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withSequence,
  FadeIn,
  SlideInRight,
} from 'react-native-reanimated';
import Colors, { AlertColors } from '../utils/colors';
import { ALERT_SEVERITY } from '../utils/constants';
import { getAlertIcon, getRelativeTime, truncateText } from '../utils/helpers';

const AlertCard = ({
  alert,
  onPress,
  onDismiss,
  compact = false,
  animated = true,
  index = 0,
}) => {
  const pulseOpacity = useSharedValue(1);
  const borderOpacity = useSharedValue(1);

  const isCritical = alert.severity === ALERT_SEVERITY.CRITICAL;

  // Pulse animation for critical alerts
  useEffect(() => {
    if (animated && isCritical) {
      borderOpacity.value = withRepeat(
        withSequence(
          withTiming(0.4, { duration: 500 }),
          withTiming(1, { duration: 500 })
        ),
        -1,
        true
      );
    }
  }, [animated, isCritical]);

  // Calculate color OUTSIDE of worklet (before useAnimatedStyle)
  const color = AlertColors[alert.severity] || AlertColors.info;

  const getSeverityLabel = () => {
    switch (alert.severity) {
      case ALERT_SEVERITY.CRITICAL:
        return 'CRITICAL';
      case ALERT_SEVERITY.HIGH:
        return 'HIGH';
      case ALERT_SEVERITY.MEDIUM:
        return 'MEDIUM';
      case ALERT_SEVERITY.LOW:
        return 'LOW';
      default:
        return 'INFO';
    }
  };

  // Use pre-calculated color in worklet
  const animatedBorderStyle = useAnimatedStyle(() => ({
    borderColor: isCritical
      ? `rgba(255, 0, 0, ${borderOpacity.value})`
      : color, // Use pre-calculated color, not function call
  }));
  const icon = getAlertIcon(alert.type);

  const CardContent = (
    <Animated.View
      entering={animated ? FadeIn.delay(index * 100).duration(300) : undefined}
      style={[
        styles.container,
        { borderLeftColor: color },
        isCritical && animatedBorderStyle,
        compact && styles.containerCompact,
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.iconContainer}>
          <Text style={styles.icon}>{icon}</Text>
        </View>
        
        <View style={styles.headerText}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>
              {alert.title || 'Emergency Alert'}
            </Text>
            <View style={[styles.severityBadge, { backgroundColor: color }]}>
              <Text style={styles.severityText}>{getSeverityLabel()}</Text>
            </View>
          </View>
          <Text style={styles.timestamp}>{getRelativeTime(alert.created_at)}</Text>
        </View>
      </View>

      {/* Message */}
      <Text
        style={[styles.message, compact && styles.messageCompact]}
        numberOfLines={compact ? 2 : 4}
      >
        {alert.message || alert.description}
      </Text>

      {/* Image preview if available */}
      {alert.image_url && !compact && (
        <Image
          source={{ uri: alert.image_url }}
          style={styles.image}
          resizeMode="cover"
        />
      )}

      {/* Location if available */}
      {alert.location && (
        <View style={styles.locationContainer}>
          <Text style={styles.locationIcon}>📍</Text>
          <Text style={styles.locationText} numberOfLines={1}>
            {alert.location}
          </Text>
        </View>
      )}

      {/* Footer */}
      {!compact && (
        <View style={styles.footer}>
          <Text style={styles.source}>
            {alert.source || 'SWARMNODE Authority'}
          </Text>
          {onDismiss && (
            <TouchableOpacity onPress={() => onDismiss(alert)} style={styles.dismissButton}>
              <Text style={styles.dismissText}>Dismiss</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </Animated.View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={() => onPress(alert)} activeOpacity={0.7}>
        {CardContent}
      </TouchableOpacity>
    );
  }

  return CardContent;
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginVertical: 6,
    marginHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  containerCompact: {
    padding: 12,
    marginVertical: 4,
    marginHorizontal: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.backgroundLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  icon: {
    fontSize: 20,
  },
  headerText: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: 'bold',
    flex: 1,
    marginRight: 8,
  },
  severityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  severityText: {
    color: Colors.textDark,
    fontSize: 10,
    fontWeight: 'bold',
  },
  timestamp: {
    color: Colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  message: {
    color: Colors.textPrimary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  messageCompact: {
    fontSize: 13,
    marginBottom: 8,
  },
  image: {
    width: '100%',
    height: 150,
    borderRadius: 8,
    marginBottom: 12,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  locationIcon: {
    fontSize: 14,
    marginRight: 4,
  },
  locationText: {
    color: Colors.textSecondary,
    fontSize: 12,
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 12,
    marginTop: 4,
  },
  source: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  dismissButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
    backgroundColor: Colors.backgroundLight,
  },
  dismissText: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
});

export default AlertCard;

