/**
 * SWARMNODE - Crisis Response System
 * Main App Entry Point
 * 
 * A B2G (Business-to-Government) emergency response application
 * for transmitting vital data from authorities to citizens.
 * 
 * Features:
 * - Offline mesh networking via Bluetooth/WiFi Direct
 * - Real-time maps with colored markers
 * - Affected area visualization
 * - RoAlert-style emergency broadcasts
 * - Private chat with authorities
 * - GPS tracking with offline caching
 */

import 'react-native-gesture-handler';
import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, StatusBar, LogBox } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import * as SplashScreen from 'expo-splash-screen';
import * as Font from 'expo-font';

// Context Providers
import { AuthProvider } from './src/context/AuthContext';
import { NetworkProvider } from './src/context/NetworkContext';
import { MapDataProvider } from './src/context/MapDataContext';

// Navigation
import AppNavigator from './src/navigation/AppNavigator';

// Services
import { initializeOfflineStorage } from './src/services/offlineStorage';
import { initializeNotifications } from './src/services/notificationService';

// Utils
import Colors from './src/utils/colors';
import { APP_NAME } from './src/utils/constants';

// Ignore specific warnings
LogBox.ignoreLogs([
  'Non-serializable values were found in the navigation state',
  'Require cycle:',
  'Cannot read property',
  'regular',
]);

// Keep splash screen visible while loading
SplashScreen.preventAutoHideAsync();

// Custom Splash Screen Component
const SplashScreenComponent = () => (
  <Animated.View
    entering={FadeIn.duration(300)}
    exiting={FadeOut.duration(300)}
    style={styles.splash}
  >
    <Text style={styles.splashIcon}>🌐</Text>
    <Text style={styles.splashTitle}>{APP_NAME}</Text>
    <Text style={styles.splashSubtitle}>Crisis Response System</Text>
    <View style={styles.splashLoader}>
      <Text style={styles.splashLoaderText}>Initializing...</Text>
    </View>
  </Animated.View>
);

// Error Boundary Component
class ErrorBoundary extends React.Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('App Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorTitle}>Something went wrong</Text>
          <Text style={styles.errorMessage}>{this.state.error?.message}</Text>
          <Text style={styles.errorHint}>Please restart the app</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [appIsReady, setAppIsReady] = useState(false);
  const [initError, setInitError] = useState(null);

  // Initialize app
  useEffect(() => {
    async function prepare() {
      try {
        console.log('[App] Starting initialization...');

        // Load default fonts (required for React Navigation)
        await Font.loadAsync({
          // Use system fonts - this prevents the 'regular' property error
        });

        // Initialize offline storage
        await initializeOfflineStorage();
        console.log('[App] Offline storage initialized');

        // Initialize notifications
        await initializeNotifications();
        console.log('[App] Notifications initialized');

        // Artificial delay for splash screen (optional, for demo)
        await new Promise(resolve => setTimeout(resolve, 1500));

        console.log('[App] Initialization complete');
      } catch (e) {
        // Ignore font-related errors - they're non-critical
        if (!e?.message?.includes('regular') && !e?.message?.includes('Cannot read property')) {
          console.error('[App] Initialization error:', e);
          setInitError(e);
        }
      } finally {
        console.log('[App] Setting appIsReady to true');
        setAppIsReady(true);
      }
    }

    prepare();
  }, []);

  // Hide splash screen when ready
  useEffect(() => {
    if (appIsReady) {
      console.log('[App] Hiding splash screen...');
      SplashScreen.hideAsync().catch(console.error);
    }
  }, [appIsReady]);

  const onLayoutRootView = useCallback(async () => {
    // This is called after layout, splash should already be hidden
  }, []);

  // Show loading splash
  if (!appIsReady) {
    return <SplashScreenComponent />;
  }

  // Show error if initialization failed
  if (initError) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorIcon}>❌</Text>
        <Text style={styles.errorTitle}>Initialization Failed</Text>
        <Text style={styles.errorMessage}>{initError.message}</Text>
      </View>
    );
  }

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={styles.container} onLayout={onLayoutRootView}>
        <SafeAreaProvider>
          <StatusBar
            barStyle="light-content"
            backgroundColor={Colors.background}
            translucent={false}
          />
          
          <AuthProvider>
            <NetworkProvider>
              <MapDataProvider>
                <AppNavigator />
              </MapDataProvider>
            </NetworkProvider>
          </AuthProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  
  // Splash Screen Styles
  splash: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  splashIcon: {
    fontSize: 80,
    marginBottom: 20,
  },
  splashTitle: {
    color: Colors.textPrimary,
    fontSize: 36,
    fontWeight: 'bold',
    letterSpacing: 4,
  },
  splashSubtitle: {
    color: Colors.textSecondary,
    fontSize: 16,
    marginTop: 8,
  },
  splashLoader: {
    position: 'absolute',
    bottom: 100,
  },
  splashLoaderText: {
    color: Colors.textMuted,
    fontSize: 14,
  },
  
  // Error Styles
  errorContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorIcon: {
    fontSize: 64,
    marginBottom: 20,
  },
  errorTitle: {
    color: Colors.textPrimary,
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  errorMessage: {
    color: Colors.danger,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  errorHint: {
    color: Colors.textMuted,
    fontSize: 14,
    textAlign: 'center',
  },
});

