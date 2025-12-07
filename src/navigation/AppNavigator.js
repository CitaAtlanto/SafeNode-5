/**
 * SWARMNODE App Navigator
 * Main navigation structure with tabs and stacks
 */

import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuth } from '../context/AuthContext';
import { useNetwork } from '../context/NetworkContext';
import {
  MainMapScreen,
  OfflineMapScreen,
  AlertsChatScreen,
  AdminScreen,
  LoginScreen,
} from '../screens';
import Colors from '../utils/colors';

// Configure navigation theme with system fonts
const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.accent,
    background: Colors.background,
    card: Colors.surface,
    text: Colors.textPrimary,
    border: Colors.border,
    notification: Colors.danger,
  },
  fonts: {
    regular: {
      fontFamily: Platform.select({
        ios: 'System',
        android: 'sans-serif',
      }),
      fontWeight: '400',
    },
    medium: {
      fontFamily: Platform.select({
        ios: 'System',
        android: 'sans-serif-medium',
      }),
      fontWeight: '500',
    },
    bold: {
      fontFamily: Platform.select({
        ios: 'System',
        android: 'sans-serif',
      }),
      fontWeight: '700',
    },
    heavy: {
      fontFamily: Platform.select({
        ios: 'System',
        android: 'sans-serif',
      }),
      fontWeight: '900',
    },
  },
};

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Custom Tab Bar Icon
const TabIcon = ({ icon, label, focused, badgeCount, statusColor }) => (
  <View style={styles.tabIconContainer}>
    <View style={styles.tabIconWrapper}>
      <Text style={[styles.tabIcon, focused && styles.tabIconFocused]}>{icon}</Text>
      {badgeCount > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badgeCount > 99 ? '99+' : badgeCount}</Text>
        </View>
      )}
      {statusColor && (
        <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
      )}
    </View>
    <Text style={[styles.tabLabel, focused && styles.tabLabelFocused]}>{label}</Text>
  </View>
);

// Main Tab Navigator
const MainTabs = () => {
  const { isAdmin, isAuthority } = useAuth();
  const { isOnline, networkStatus, meshPeerCount } = useNetwork();

  // Get network status color for offline tab
  const getNetworkStatusColor = () => {
    if (isOnline) return Colors.safe;
    if (meshPeerCount > 0) return Colors.warning;
    return Colors.danger;
  };

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarShowLabel: false,
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tab.Screen
        name="MainMap"
        component={MainMapScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="🗺️" label="Live Map" focused={focused} />
          ),
        }}
      />
      
      <Tab.Screen
        name="OfflineMap"
        component={OfflineMapScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon
              icon="📡"
              label="Offline"
              focused={focused}
              statusColor={getNetworkStatusColor()}
            />
          ),
        }}
      />
      
      <Tab.Screen
        name="AlertsChat"
        component={AlertsChatScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="🚨" label="Alerts" focused={focused} />
          ),
        }}
      />
      
      {/* Admin tab - only visible for authorities */}
      {(isAdmin || isAuthority) && (
        <Tab.Screen
          name="Admin"
          component={AdminScreen}
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon icon="👮" label="Admin" focused={focused} />
            ),
          }}
        />
      )}
    </Tab.Navigator>
  );
};

// Root Stack Navigator
const AppNavigator = () => {
  const { user, loading } = useAuth();
  
  console.log('[AppNavigator] Auth state:', { user: !!user, loading });

  // Show loading while auth initializes
  if (loading) {
    console.log('[AppNavigator] Showing loading screen');
    return (
      <View style={{ flex: 1, backgroundColor: Colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: Colors.textPrimary }}>Loading...</Text>
      </View>
    );
  }

  const initialRoute = user ? "Main" : "Login";
  console.log('[AppNavigator] Rendering navigation, initialRoute:', initialRoute);

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.background },
          animation: 'slide_from_right',
        }}
        initialRouteName={initialRoute}
      >
        <Stack.Screen 
          name="Main" 
          component={MainTabs}
          listeners={{
            focus: () => console.log('[AppNavigator] Main screen focused'),
          }}
        />
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          listeners={{
            focus: () => console.log('[AppNavigator] Login screen focused'),
          }}
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Colors.backgroundCard,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    height: 70,
    paddingTop: 8,
    paddingBottom: 12,
  },
  tabIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconWrapper: {
    position: 'relative',
  },
  tabIcon: {
    fontSize: 24,
    opacity: 0.6,
  },
  tabIconFocused: {
    opacity: 1,
  },
  tabLabel: {
    color: Colors.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
  tabLabelFocused: {
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -10,
    backgroundColor: Colors.danger,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: Colors.textPrimary,
    fontSize: 9,
    fontWeight: 'bold',
  },
  statusDot: {
    position: 'absolute',
    bottom: -2,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Colors.backgroundCard,
  },
});

export default AppNavigator;

