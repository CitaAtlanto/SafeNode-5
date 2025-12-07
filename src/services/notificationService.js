/**
 * SWARMNODE Notification Service
 * Handles push notifications and local alerts
 */

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { ALERT_SEVERITY, ALERT_TYPES } from '../utils/constants';
import { getAlertIcon } from '../utils/helpers';
import Colors from '../utils/colors';

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

let notificationListener = null;
let responseListener = null;
let notificationCallbacks = [];

/**
 * Initialize notification service
 */
export const initializeNotifications = async () => {
  try {
    // Request permissions
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.warn('[Notifications] Permission not granted');
      return { success: false, error: 'Permission not granted' };
    }

    // Get push token for remote notifications (skip in Expo Go)
    let pushToken = null;
    // Skip push token in Expo Go - only works in development builds
    if (false) { // Disabled for Expo Go compatibility
      if (Device.isDevice) {
        try {
          const tokenData = await Notifications.getExpoPushTokenAsync({
            projectId: 'your-project-id', // Replace with your Expo project ID
          });
          pushToken = tokenData.data;
        } catch (e) {
          console.warn('[Notifications] Could not get push token:', e);
        }
      }
    }

    // Set up notification channels for Android
    if (Platform.OS === 'android') {
      await setupAndroidChannels();
    }

    // Set up listeners
    setupListeners();

    return { success: true, pushToken };
  } catch (error) {
    console.error('[Notifications] Initialization error:', error);
    return { success: false, error };
  }
};

/**
 * Set up Android notification channels
 */
const setupAndroidChannels = async () => {
  // Critical alerts channel
  await Notifications.setNotificationChannelAsync('critical-alerts', {
    name: 'Critical Alerts',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 500, 200, 500, 200, 500],
    lightColor: Colors.danger,
    sound: 'alert.wav',
    bypassDnd: true,
  });

  // High priority alerts
  await Notifications.setNotificationChannelAsync('high-alerts', {
    name: 'High Priority Alerts',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: Colors.warning,
    sound: 'alert.wav',
  });

  // General notifications
  await Notifications.setNotificationChannelAsync('general', {
    name: 'General Notifications',
    importance: Notifications.AndroidImportance.DEFAULT,
    lightColor: Colors.primary,
  });

  // Messages
  await Notifications.setNotificationChannelAsync('messages', {
    name: 'Messages',
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: Colors.accent,
  });
};

/**
 * Set up notification listeners
 */
const setupListeners = () => {
  // Handle notification received while app is foregrounded
  notificationListener = Notifications.addNotificationReceivedListener(notification => {
    console.log('[Notifications] Received:', notification);
    notifyCallbacks('received', notification);
  });

  // Handle notification response (user tapped on notification)
  responseListener = Notifications.addNotificationResponseReceivedListener(response => {
    console.log('[Notifications] Response:', response);
    notifyCallbacks('response', response);
  });
};

/**
 * Add notification callback
 */
export const addNotificationCallback = (callback) => {
  notificationCallbacks.push(callback);
  return () => {
    notificationCallbacks = notificationCallbacks.filter(c => c !== callback);
  };
};

/**
 * Notify all callbacks
 */
const notifyCallbacks = (event, data) => {
  notificationCallbacks.forEach(callback => {
    try {
      callback(event, data);
    } catch (error) {
      console.error('[Notifications] Callback error:', error);
    }
  });
};

/**
 * Show a local notification
 */
export const showLocalNotification = async ({
  title,
  body,
  data = {},
  categoryIdentifier = 'general',
  priority = 'default',
}) => {
  try {
    const channelId = getChannelForPriority(priority);

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        categoryIdentifier,
        sound: priority === 'critical' || priority === 'high' ? 'alert.wav' : 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
      },
      trigger: null, // Immediate
    });

    return notificationId;
  } catch (error) {
    console.error('[Notifications] Show notification error:', error);
    return null;
  }
};

/**
 * Show an emergency alert notification
 */
export const showEmergencyAlert = async (alert) => {
  const icon = getAlertIcon(alert.type);
  const channelId = alert.severity === ALERT_SEVERITY.CRITICAL ? 'critical-alerts' : 'high-alerts';

  return await showLocalNotification({
    title: `${icon} ${alert.title || 'Emergency Alert'}`,
    body: alert.message || alert.description,
    data: {
      type: 'alert',
      alertId: alert.id,
      alertType: alert.type,
      severity: alert.severity,
    },
    priority: alert.severity === ALERT_SEVERITY.CRITICAL ? 'critical' : 'high',
  });
};

/**
 * Show a message notification
 */
export const showMessageNotification = async (message, sender) => {
  return await showLocalNotification({
    title: `Message from ${sender.name || 'Authority'}`,
    body: message.content,
    data: {
      type: 'message',
      messageId: message.id,
      conversationId: message.conversationId,
      senderId: sender.id,
    },
    categoryIdentifier: 'messages',
    priority: 'high',
  });
};

/**
 * Show a geofence alert notification
 */
export const showGeofenceAlert = async (geofence, event) => {
  const title = event === 'enter' 
    ? `⚠️ Entering ${geofence.name}` 
    : `✅ Leaving ${geofence.name}`;
  
  return await showLocalNotification({
    title,
    body: geofence.description || `You have ${event === 'enter' ? 'entered' : 'left'} a monitored zone.`,
    data: {
      type: 'geofence',
      geofenceId: geofence.id,
      event,
    },
    priority: geofence.severity || 'default',
  });
};

/**
 * Show mesh network notification
 */
export const showMeshNotification = async (type, data) => {
  let title, body;

  switch (type) {
    case 'peer_connected':
      title = '📡 Mesh Network';
      body = `Connected to ${data.name || 'a nearby device'}`;
      break;
    case 'alert_received':
      return await showEmergencyAlert(data.payload);
    case 'message_received':
      title = '💬 Mesh Message';
      body = data.payload.content || 'New message received via mesh';
      break;
    default:
      title = '📡 Mesh Update';
      body = 'Received data from mesh network';
  }

  return await showLocalNotification({
    title,
    body,
    data: { type: 'mesh', ...data },
    priority: 'default',
  });
};

/**
 * Get notification channel for priority
 */
const getChannelForPriority = (priority) => {
  switch (priority) {
    case 'critical':
      return 'critical-alerts';
    case 'high':
      return 'high-alerts';
    default:
      return 'general';
  }
};

/**
 * Schedule a notification
 */
export const scheduleNotification = async ({
  title,
  body,
  data = {},
  trigger,
}) => {
  try {
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
      },
      trigger,
    });

    return notificationId;
  } catch (error) {
    console.error('[Notifications] Schedule error:', error);
    return null;
  }
};

/**
 * Cancel a scheduled notification
 */
export const cancelNotification = async (notificationId) => {
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch (error) {
    console.error('[Notifications] Cancel error:', error);
  }
};

/**
 * Cancel all notifications
 */
export const cancelAllNotifications = async () => {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.error('[Notifications] Cancel all error:', error);
  }
};

/**
 * Get all scheduled notifications
 */
export const getScheduledNotifications = async () => {
  try {
    return await Notifications.getAllScheduledNotificationsAsync();
  } catch (error) {
    console.error('[Notifications] Get scheduled error:', error);
    return [];
  }
};

/**
 * Set badge count
 */
export const setBadgeCount = async (count) => {
  try {
    await Notifications.setBadgeCountAsync(count);
  } catch (error) {
    console.error('[Notifications] Set badge error:', error);
  }
};

/**
 * Clear badge
 */
export const clearBadge = async () => {
  await setBadgeCount(0);
};

/**
 * Dismiss all delivered notifications
 */
export const dismissAllNotifications = async () => {
  try {
    await Notifications.dismissAllNotificationsAsync();
  } catch (error) {
    console.error('[Notifications] Dismiss all error:', error);
  }
};

/**
 * Cleanup notification service
 */
export const cleanupNotifications = () => {
  if (notificationListener) {
    Notifications.removeNotificationSubscription(notificationListener);
  }
  if (responseListener) {
    Notifications.removeNotificationSubscription(responseListener);
  }
  notificationCallbacks = [];
};

export default {
  initializeNotifications,
  addNotificationCallback,
  showLocalNotification,
  showEmergencyAlert,
  showMessageNotification,
  showGeofenceAlert,
  showMeshNotification,
  scheduleNotification,
  cancelNotification,
  cancelAllNotifications,
  getScheduledNotifications,
  setBadgeCount,
  clearBadge,
  dismissAllNotifications,
  cleanupNotifications,
};

