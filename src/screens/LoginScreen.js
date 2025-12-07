/**
 * SWARMNODE Login Screen
 * Authentication for citizens and authorities
 * Supports: Email/Password, Magic Link (OTP), Password Reset
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, FadeOut } from 'react-native-reanimated';
import { useAuth } from '../context/AuthContext';
import Colors from '../utils/colors';
import { USER_ROLES, DEMO_MODE } from '../utils/constants';
import { isValidEmail } from '../utils/helpers';

const LoginScreen = ({ navigation }) => {
  console.log('[LoginScreen] Rendering...');
  const { 
    login, 
    loginWithOTP,
    verifyOTPCode,
    register, 
    demoLogin, 
    requestPasswordReset,
    loading,
    isDemoMode,
  } = useAuth();
  
  const [mode, setMode] = useState('login'); // login, register, forgot, otp
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [errors, setErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState('');
  const [showOTPModal, setShowOTPModal] = useState(false);
  const [otpEmail, setOtpEmail] = useState('');

  // Validate form
  const validateForm = () => {
    const newErrors = {};

    if (!email) {
      newErrors.email = 'Email is required';
    } else if (!isValidEmail(email)) {
      newErrors.email = 'Invalid email format';
    }

    if (mode === 'login' || mode === 'register') {
      if (!password) {
        newErrors.password = 'Password is required';
      } else if (password.length < 6) {
        newErrors.password = 'Password must be at least 6 characters';
      }
    }

    if (mode === 'register') {
      if (!fullName || fullName.trim().length < 2) {
        newErrors.fullName = 'Name is required (min 2 characters)';
      }
      if (password !== confirmPassword) {
        newErrors.confirmPassword = 'Passwords do not match';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle login
  const handleLogin = async () => {
    if (!validateForm()) return;

    const result = await login(email, password);
    
    if (result.success) {
      navigation.replace('Main');
    } else {
      Alert.alert('Login Failed', result.error || 'Invalid credentials');
    }
  };

  // Handle Magic Link login
  const handleMagicLinkLogin = async () => {
    if (!email || !isValidEmail(email)) {
      setErrors({ email: 'Please enter a valid email' });
      return;
    }

    const result = await loginWithOTP(email);
    
    if (result.success) {
      setOtpEmail(email);
      setShowOTPModal(true);
      setSuccessMessage(result.message);
    } else {
      Alert.alert('Error', result.error || 'Failed to send magic link');
    }
  };

  // Handle OTP verification
  const handleVerifyOTP = async () => {
    if (!otpCode || otpCode.length < 6) {
      Alert.alert('Error', 'Please enter the 6-digit code from your email');
      return;
    }

    const result = await verifyOTPCode(otpEmail, otpCode);
    
    if (result.success) {
      setShowOTPModal(false);
      navigation.replace('Main');
    } else {
      Alert.alert('Verification Failed', result.error || 'Invalid code');
    }
  };

  // Handle register
  const handleRegister = async () => {
    if (!validateForm()) return;

    const result = await register(email, password, { fullName, phone });
    
    if (result.success) {
      if (result.needsVerification) {
        Alert.alert(
          'Registration Successful! 🎉',
          'Please check your email to verify your account before logging in.',
          [{ text: 'OK', onPress: () => setMode('login') }]
        );
      } else {
        Alert.alert(
          'Registration Successful',
          'You can now log in with your credentials.',
          [{ text: 'OK', onPress: () => setMode('login') }]
        );
      }
      // Clear form
      setPassword('');
      setConfirmPassword('');
    } else {
      Alert.alert('Registration Failed', result.error);
    }
  };

  // Handle password reset request
  const handleForgotPassword = async () => {
    if (!email || !isValidEmail(email)) {
      setErrors({ email: 'Please enter your email address' });
      return;
    }

    const result = await requestPasswordReset(email);
    
    if (result.success) {
      Alert.alert(
        'Password Reset Sent 📧',
        result.message,
        [{ text: 'OK', onPress: () => setMode('login') }]
      );
    } else {
      Alert.alert('Error', result.error || 'Failed to send reset email');
    }
  };

  // Handle demo login
  const handleDemoLogin = async (role) => {
    const result = await demoLogin(role);
    
    if (result.success) {
      navigation.replace('Main');
    } else {
      Alert.alert('Error', 'Failed to start demo mode');
    }
  };

  // Switch mode and clear errors
  const switchMode = (newMode) => {
    setMode(newMode);
    setErrors({});
    setSuccessMessage('');
  };

  // Render form title
  const getFormTitle = () => {
    switch (mode) {
      case 'register': return 'Create Account';
      case 'forgot': return 'Reset Password';
      default: return 'Welcome Back';
    }
  };

  // Render form subtitle
  const getFormSubtitle = () => {
    switch (mode) {
      case 'register': return 'Join the crisis response network';
      case 'forgot': return "Enter your email and we'll send you a reset link";
      default: return 'Sign in to continue';
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Logo/Header */}
        <Animated.View entering={FadeIn.duration(500)} style={styles.header}>
          <Text style={styles.logo}>🌐</Text>
          <View style={styles.appNameContainer}>
            <Text style={styles.appName}>Safe</Text>
            <Text style={styles.appNameRed}>Node</Text>
            <Text style={styles.appName}> 5</Text>
          </View>
          <Text style={styles.tagline}>Crisis Response System</Text>
          {isDemoMode && (
            <View style={styles.demoBadge}>
              <Text style={styles.demoBadgeText}>DEMO MODE</Text>
            </View>
          )}
        </Animated.View>

        {/* Form */}
        <Animated.View entering={FadeInUp.duration(500).delay(200)} style={styles.form}>
          <Text style={styles.formTitle}>{getFormTitle()}</Text>
          <Text style={styles.formSubtitle}>{getFormSubtitle()}</Text>

          {/* Success Message */}
          {successMessage && (
            <Animated.View entering={FadeIn} style={styles.successBox}>
              <Text style={styles.successText}>✓ {successMessage}</Text>
            </Animated.View>
          )}

          {/* Name Field (Register only) */}
          {mode === 'register' && (
            <Animated.View entering={FadeIn} style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Full Name</Text>
              <TextInput
                style={[styles.input, errors.fullName && styles.inputError]}
                placeholder="Your name"
                placeholderTextColor={Colors.textMuted}
                value={fullName}
                onChangeText={setFullName}
                autoCapitalize="words"
              />
              {errors.fullName && (
                <Text style={styles.errorText}>{errors.fullName}</Text>
              )}
            </Animated.View>
          )}

          {/* Email Field */}
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Email</Text>
            <TextInput
              style={[styles.input, errors.email && styles.inputError]}
              placeholder="your@email.com"
              placeholderTextColor={Colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
            {errors.email && (
              <Text style={styles.errorText}>{errors.email}</Text>
            )}
          </View>

          {/* Password Field (Login/Register only) */}
          {(mode === 'login' || mode === 'register') && (
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Password</Text>
              <TextInput
                style={[styles.input, errors.password && styles.inputError]}
                placeholder="••••••••"
                placeholderTextColor={Colors.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
              {errors.password && (
                <Text style={styles.errorText}>{errors.password}</Text>
              )}
            </View>
          )}

          {/* Confirm Password (Register only) */}
          {mode === 'register' && (
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Confirm Password</Text>
              <TextInput
                style={[styles.input, errors.confirmPassword && styles.inputError]}
                placeholder="••••••••"
                placeholderTextColor={Colors.textMuted}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
              />
              {errors.confirmPassword && (
                <Text style={styles.errorText}>{errors.confirmPassword}</Text>
              )}
            </View>
          )}

          {/* Phone Field (Register only) */}
          {mode === 'register' && (
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Phone (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="+40 700 000 000"
                placeholderTextColor={Colors.textMuted}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />
            </View>
          )}

          {/* Submit Button */}
          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={
              mode === 'login' ? handleLogin : 
              mode === 'register' ? handleRegister : 
              handleForgotPassword
            }
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.textDark} />
            ) : (
              <Text style={styles.submitButtonText}>
                {mode === 'login' ? 'Login' : 
                 mode === 'register' ? 'Create Account' : 
                 'Send Reset Link'}
              </Text>
            )}
          </TouchableOpacity>

          {/* Magic Link Option (Login only) */}
          {mode === 'login' && !isDemoMode && (
            <TouchableOpacity
              style={styles.magicLinkButton}
              onPress={handleMagicLinkLogin}
              disabled={loading}
            >
              <Text style={styles.magicLinkText}>✨ Login with Magic Link</Text>
            </TouchableOpacity>
          )}

          {/* Forgot Password (Login only) */}
          {mode === 'login' && (
            <TouchableOpacity
              style={styles.forgotPassword}
              onPress={() => switchMode('forgot')}
            >
              <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
            </TouchableOpacity>
          )}

          {/* Switch Mode */}
          <TouchableOpacity
            style={styles.switchMode}
            onPress={() => switchMode(mode === 'login' ? 'register' : 'login')}
          >
            <Text style={styles.switchModeText}>
              {mode === 'login'
                ? "Don't have an account? Register"
                : mode === 'register'
                ? 'Already have an account? Login'
                : '← Back to Login'}
            </Text>
          </TouchableOpacity>
        </Animated.View>

        {/* Demo Modes */}
        <Animated.View entering={FadeInDown.duration(500).delay(400)} style={styles.demoSection}>
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>Demo Modes</Text>
            <View style={styles.dividerLine} />
          </View>

          <Text style={styles.demoNote}>
            Try the app without registration
          </Text>

          <View style={styles.demoButtons}>
            <TouchableOpacity
              style={styles.demoButton}
              onPress={() => handleDemoLogin(USER_ROLES.CITIZEN)}
              disabled={loading}
            >
              <Text style={styles.demoButtonIcon}>👤</Text>
              <Text style={styles.demoButtonText}>Citizen</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.demoButton, styles.demoButtonAuthority]}
              onPress={() => handleDemoLogin(USER_ROLES.AUTHORITY)}
              disabled={loading}
            >
              <Text style={styles.demoButtonIcon}>👮</Text>
              <Text style={styles.demoButtonText}>Authority</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.demoButton, styles.demoButtonAdmin]}
              onPress={() => handleDemoLogin(USER_ROLES.ADMIN)}
              disabled={loading}
            >
              <Text style={styles.demoButtonIcon}>⚙️</Text>
              <Text style={styles.demoButtonText}>Admin</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Back Button */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.replace('Main')}
        >
          <Text style={styles.backButtonText}>← Continue as Guest</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* OTP Verification Modal */}
      <Modal
        visible={showOTPModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowOTPModal(false)}
      >
        <View style={styles.modalOverlay}>
          <Animated.View entering={FadeIn} style={styles.modalContent}>
            <Text style={styles.modalTitle}>Enter Verification Code</Text>
            <Text style={styles.modalSubtitle}>
              We sent a 6-digit code to {otpEmail}
            </Text>

            <TextInput
              style={styles.otpInput}
              placeholder="000000"
              placeholderTextColor={Colors.textMuted}
              value={otpCode}
              onChangeText={setOtpCode}
              keyboardType="number-pad"
              maxLength={6}
              autoFocus
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalButtonSecondary}
                onPress={() => {
                  setShowOTPModal(false);
                  setOtpCode('');
                }}
              >
                <Text style={styles.modalButtonSecondaryText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButtonPrimary, loading && styles.submitButtonDisabled]}
                onPress={handleVerifyOTP}
                disabled={loading || otpCode.length < 6}
              >
                {loading ? (
                  <ActivityIndicator color={Colors.textDark} />
                ) : (
                  <Text style={styles.modalButtonPrimaryText}>Verify</Text>
                )}
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.resendLink}
              onPress={handleMagicLinkLogin}
              disabled={loading}
            >
              <Text style={styles.resendLinkText}>Resend Code</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logo: {
    fontSize: 64,
    marginBottom: 12,
  },
  appNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appName: {
    color: Colors.textPrimary,
    fontSize: 32,
    fontWeight: 'bold',
    letterSpacing: 4,
  },
  appNameRed: {
    color: '#8B0000',
    fontSize: 32,
    fontWeight: 'bold',
    letterSpacing: 4,
  },
  tagline: {
    color: Colors.textSecondary,
    fontSize: 14,
    marginTop: 4,
  },
  demoBadge: {
    backgroundColor: Colors.warning,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 12,
  },
  demoBadgeText: {
    color: Colors.textDark,
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  form: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  formTitle: {
    color: Colors.textPrimary,
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 4,
    textAlign: 'center',
  },
  formSubtitle: {
    color: Colors.textMuted,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  successBox: {
    backgroundColor: 'rgba(76, 175, 80, 0.1)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.success,
  },
  successText: {
    color: Colors.success,
    fontSize: 14,
    textAlign: 'center',
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
    marginBottom: 8,
  },
  input: {
    backgroundColor: Colors.backgroundLight,
    borderRadius: 12,
    padding: 16,
    color: Colors.textPrimary,
    fontSize: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  inputError: {
    borderColor: Colors.danger,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 12,
    marginTop: 4,
  },
  submitButton: {
    backgroundColor: Colors.accent,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: Colors.textDark,
    fontSize: 17,
    fontWeight: '600',
  },
  magicLinkButton: {
    backgroundColor: 'rgba(155, 89, 182, 0.1)',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
    borderWidth: 1,
    borderColor: 'rgba(155, 89, 182, 0.3)',
  },
  magicLinkText: {
    color: '#9b59b6',
    fontSize: 15,
    fontWeight: '500',
  },
  forgotPassword: {
    marginTop: 16,
    alignItems: 'center',
  },
  forgotPasswordText: {
    color: Colors.textMuted,
    fontSize: 14,
  },
  switchMode: {
    marginTop: 16,
    alignItems: 'center',
  },
  switchModeText: {
    color: Colors.accent,
    fontSize: 14,
  },
  demoSection: {
    marginBottom: 24,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  dividerText: {
    color: Colors.textMuted,
    fontSize: 13,
    marginHorizontal: 16,
  },
  demoNote: {
    color: Colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 16,
  },
  demoButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  demoButton: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    minWidth: 90,
  },
  demoButtonAuthority: {
    borderColor: Colors.warning,
  },
  demoButtonAdmin: {
    borderColor: Colors.danger,
  },
  demoButtonIcon: {
    fontSize: 24,
    marginBottom: 4,
  },
  demoButtonText: {
    color: Colors.textPrimary,
    fontSize: 12,
    fontWeight: '500',
  },
  backButton: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  backButtonText: {
    color: Colors.textSecondary,
    fontSize: 15,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalTitle: {
    color: Colors.textPrimary,
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalSubtitle: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  otpInput: {
    backgroundColor: Colors.backgroundLight,
    borderRadius: 12,
    padding: 16,
    color: Colors.textPrimary,
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    letterSpacing: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 24,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButtonSecondary: {
    flex: 1,
    backgroundColor: Colors.backgroundLight,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalButtonSecondaryText: {
    color: Colors.textSecondary,
    fontSize: 16,
    fontWeight: '500',
  },
  modalButtonPrimary: {
    flex: 1,
    backgroundColor: Colors.accent,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  modalButtonPrimaryText: {
    color: Colors.textDark,
    fontSize: 16,
    fontWeight: '600',
  },
  resendLink: {
    marginTop: 16,
    alignItems: 'center',
  },
  resendLinkText: {
    color: Colors.accent,
    fontSize: 14,
  },
});

export default LoginScreen;
