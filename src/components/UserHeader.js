/**
 * SWARMNODE User Header Component
 * Global header with user info and logout button
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import Colors from '../utils/colors';

const UserHeader = ({ title, showBack = false }) => {
  const navigation = useNavigation();
  const { user, isAuthenticated, isDemoMode, logout } = useAuth();

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
            navigation.replace('Login');
          },
        },
      ]
    );
  };

  const handleLogin = () => {
    navigation.navigate('Login');
  };

  return (
    <View style={styles.container}>
      {/* Left side - Back button or spacer */}
      <View style={styles.left}>
        {showBack && (
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Text style={styles.backButtonText}>←</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Center - Title (optional) */}
      {title && (
        <View style={styles.center}>
          <Text style={styles.title}>{title}</Text>
        </View>
      )}

      {/* Right side - User info & logout/login */}
      <View style={styles.right}>
        {isAuthenticated ? (
          <View style={styles.userSection}>
            <View style={styles.userInfo}>
              <Text style={styles.userName} numberOfLines={1}>
                {user?.fullName || 'User'}
              </Text>
              {isDemoMode && <Text style={styles.demoTag}>DEMO</Text>}
            </View>
            <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
              <Text style={styles.logoutIcon}>🚪</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.loginButton} onPress={handleLogin}>
            <Text style={styles.loginIcon}>👤</Text>
            <Text style={styles.loginText}>Login</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.backgroundCard,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  left: {
    width: 50,
  },
  backButton: {
    padding: 8,
  },
  backButtonText: {
    color: Colors.textPrimary,
    fontSize: 20,
  },
  center: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    color: Colors.textPrimary,
    fontSize: 18,
    fontWeight: 'bold',
  },
  right: {
    minWidth: 100,
    alignItems: 'flex-end',
  },
  userSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  userInfo: {
    alignItems: 'flex-end',
    maxWidth: 100,
  },
  userName: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  demoTag: {
    color: Colors.warning,
    fontSize: 10,
    fontWeight: 'bold',
  },
  logoutButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.backgroundLight,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  logoutIcon: {
    fontSize: 16,
  },
  loginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    gap: 4,
  },
  loginIcon: {
    fontSize: 14,
  },
  loginText: {
    color: Colors.textDark,
    fontSize: 13,
    fontWeight: '600',
  },
});

export default UserHeader;

