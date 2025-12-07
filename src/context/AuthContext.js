/**
 * SWARMNODE Auth Context
 * Provides authentication state and functions throughout the app
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { 
  supabase, 
  signIn, 
  signOut, 
  signUp, 
  signInWithOTP,
  verifyOTP,
  getCurrentUser, 
  getSession,
  resetPassword,
  updatePassword,
  updateUserProfile,
  resendVerificationEmail,
  getUserProfile,
  removeAllChannels,
} from '../services/supabase';
import { saveUserData, getUserData, clearUserData } from '../services/offlineStorage';
import { USER_ROLES, DEMO_MODE } from '../utils/constants';

const AuthContext = createContext({});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isAuthority, setIsAuthority] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [authError, setAuthError] = useState(null);

  // Initialize auth state
  useEffect(() => {
    initializeAuth();
    
    // Listen for auth changes (only if supabase is available)
    if (supabase?.auth) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange(
        async (event, newSession) => {
          console.log('[Auth] State changed:', event);
          setSession(newSession);
          
          if (event === 'SIGNED_IN' && newSession?.user) {
            await handleUserChange(newSession.user);
          } else if (event === 'SIGNED_OUT') {
            handleSignOut();
          } else if (event === 'USER_UPDATED' && newSession?.user) {
            await handleUserChange(newSession.user);
          } else if (event === 'PASSWORD_RECOVERY') {
            // Handle password recovery flow
            console.log('[Auth] Password recovery event');
          }
        }
      );

      return () => {
        subscription?.unsubscribe();
      };
    }
  }, []);

  const initializeAuth = async () => {
    try {
      // Try to get current session
      const currentSession = await getSession();
      setSession(currentSession);

      if (currentSession?.user) {
        // User is logged in via Supabase - definitely not a demo user
        await handleUserChange(currentSession.user);
      } else {
        // Check for cached user data (offline mode)
        const cachedUser = await getUserData();
        if (cachedUser) {
          // If Supabase is available, user should not be demo
          // Force update if user is marked as demo but Supabase works
          if (cachedUser.isDemo && supabase?.auth) {
            console.log('[Auth] Updating cached demo user to real user (Supabase available)');
            cachedUser.isDemo = false;
            await saveUserData(cachedUser);
          }
          setUser(cachedUser);
          checkUserRole(cachedUser);
        }
      }
    } catch (error) {
      console.error('[Auth] Initialization error:', error);
      setAuthError(error.message);
      // Try to load cached user
      const cachedUser = await getUserData();
      if (cachedUser) {
        // If Supabase is available, user should not be demo
        // Force update if user is marked as demo but Supabase works
        if (cachedUser.isDemo && supabase?.auth) {
          console.log('[Auth] Updating cached demo user to real user (Supabase available)');
          cachedUser.isDemo = false;
          await saveUserData(cachedUser);
        }
        setUser(cachedUser);
        checkUserRole(cachedUser);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUserChange = async (authUser) => {
    const userData = {
      id: authUser.id,
      email: authUser.email,
      fullName: authUser.user_metadata?.full_name || '',
      role: authUser.user_metadata?.role || USER_ROLES.CITIZEN,
      phone: authUser.user_metadata?.phone || '',
      createdAt: authUser.created_at,
      emailConfirmedAt: authUser.email_confirmed_at,
      isDemo: false, // User from Supabase is NOT a demo user
    };

    setUser(userData);
    setEmailVerified(!!authUser.email_confirmed_at);
    checkUserRole(userData);
    await saveUserData(userData);

    // Also fetch profile from database
    try {
      const profileData = await getUserProfile(authUser.id);
      if (profileData) {
        setProfile(profileData);
        // Update role from profile if different
        if (profileData.role && profileData.role !== userData.role) {
          userData.role = profileData.role;
          setUser(userData);
          checkUserRole(userData);
        }
      }
    } catch (e) {
      console.warn('[Auth] Could not fetch profile:', e.message);
    }
  };

  const handleSignOut = () => {
    setUser(null);
    setProfile(null);
    setSession(null);
    setIsAdmin(false);
    setIsAuthority(false);
    setEmailVerified(false);
    setAuthError(null);
  };

  const checkUserRole = (userData) => {
    const role = userData?.role;
    setIsAdmin(role === USER_ROLES.ADMIN);
    setIsAuthority(role === USER_ROLES.AUTHORITY || role === USER_ROLES.ADMIN || role === USER_ROLES.EMERGENCY_SERVICES);
  };

  // Login function
  const login = useCallback(async (email, password) => {
    try {
      setLoading(true);
      setAuthError(null);
      
      const { user: authUser, session: newSession } = await signIn(email, password);
      
      if (authUser && newSession) {
        // Set session first - this is critical for Supabase operations
        setSession(newSession);
        
        // User logged in via Supabase - definitely not demo
        // Clear any cached demo user data first
        const cachedUser = await getUserData();
        if (cachedUser?.isDemo) {
          console.log('[Auth] Clearing cached demo user after successful Supabase login');
          await clearUserData();
        }
        await handleUserChange(authUser);
      }
      
      return { success: true };
    } catch (error) {
      console.error('[Auth] Login error:', error);
      setAuthError(error.message);
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  }, []);

  // Login with OTP (Magic Link)
  const loginWithOTP = useCallback(async (email) => {
    try {
      setLoading(true);
      setAuthError(null);
      
      await signInWithOTP(email);
      
      return { success: true, message: 'Check your email for the magic link!' };
    } catch (error) {
      console.error('[Auth] OTP Login error:', error);
      setAuthError(error.message);
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  }, []);

  // Verify OTP code
  const verifyOTPCode = useCallback(async (email, token) => {
    try {
      setLoading(true);
      setAuthError(null);
      
      const { user: authUser } = await verifyOTP(email, token);
      
      if (authUser) {
        await handleUserChange(authUser);
      }
      
      return { success: true };
    } catch (error) {
      console.error('[Auth] OTP Verification error:', error);
      setAuthError(error.message);
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  }, []);

  // Register function
  const register = useCallback(async (email, password, userData = {}) => {
    try {
      setLoading(true);
      setAuthError(null);
      
      const { user: authUser } = await signUp(email, password, userData);
      
      return { 
        success: true, 
        user: authUser,
        needsVerification: authUser && !authUser.email_confirmed_at,
      };
    } catch (error) {
      console.error('[Auth] Register error:', error);
      setAuthError(error.message);
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  }, []);

  // Logout function
  const logout = useCallback(async () => {
    try {
      setLoading(true);
      
      // Clean up all realtime channels to free connections
      await removeAllChannels();
      
      await signOut();
      handleSignOut();
      await clearUserData();
      return { success: true };
    } catch (error) {
      console.error('[Auth] Logout error:', error);
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  }, []);

  // Request password reset
  const requestPasswordReset = useCallback(async (email) => {
    try {
      setLoading(true);
      setAuthError(null);
      
      await resetPassword(email);
      
      return { 
        success: true, 
        message: 'Check your email for password reset instructions',
      };
    } catch (error) {
      console.error('[Auth] Password reset request error:', error);
      setAuthError(error.message);
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  }, []);

  // Update password (when logged in)
  const changePassword = useCallback(async (newPassword) => {
    try {
      setLoading(true);
      setAuthError(null);
      
      await updatePassword(newPassword);
      
      return { success: true, message: 'Password updated successfully' };
    } catch (error) {
      console.error('[Auth] Password change error:', error);
      setAuthError(error.message);
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  }, []);

  // Update profile
  const updateProfile = useCallback(async (updates) => {
    try {
      setLoading(true);
      setAuthError(null);
      
      const { user: updatedUser } = await updateUserProfile(updates);

      if (updatedUser) {
        await handleUserChange(updatedUser);
      }

      return { success: true };
    } catch (error) {
      console.error('[Auth] Update profile error:', error);
      setAuthError(error.message);
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  }, []);

  // Resend verification email
  const resendVerification = useCallback(async () => {
    try {
      setLoading(true);
      setAuthError(null);
      
      if (!user?.email) {
        throw new Error('No email address found');
      }
      
      await resendVerificationEmail(user.email);
      
      return { 
        success: true, 
        message: 'Verification email sent',
      };
    } catch (error) {
      console.error('[Auth] Resend verification error:', error);
      setAuthError(error.message);
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Demo login for testing - now authenticates with Supabase
  const demoLogin = useCallback(async (role = USER_ROLES.CITIZEN) => {
    try {
      setLoading(true);
      setAuthError(null);
      
      // Map role to demo account email
      const demoEmails = {
        [USER_ROLES.CITIZEN]: 'demo-citizen@safenode.local',
        [USER_ROLES.AUTHORITY]: 'demo-authority@safenode.local',
        [USER_ROLES.ADMIN]: 'demo-admin@safenode.local',
        [USER_ROLES.EMERGENCY_SERVICES]: 'demo-authority@safenode.local', // Use authority account
      };
      
      const demoEmail = demoEmails[role] || demoEmails[USER_ROLES.CITIZEN];
      const demoPassword = '12345678'; // Standard password for all demo accounts
      
      console.log('[Auth] Demo login: Attempting Supabase authentication for', demoEmail);
      
      // Try to authenticate with Supabase first
      if (supabase) {
        try {
          const { user: authUser, session: newSession, error: signInError } = await signIn(demoEmail, demoPassword);
          
          if (authUser && newSession && !signInError) {
            // Successfully authenticated with Supabase
            console.log('[Auth] Demo login: Successfully authenticated with Supabase');
            setSession(newSession);
            
            // Clear any cached demo user data
            const cachedUser = await getUserData();
            if (cachedUser?.isDemo) {
              console.log('[Auth] Clearing cached demo user after successful Supabase login');
              await clearUserData();
            }
            
            await handleUserChange(authUser);
            return { success: true, user: authUser };
          } else {
            console.warn('[Auth] Demo login: Supabase authentication failed, using local demo:', signInError?.message);
            // Fall through to local demo mode
          }
        } catch (supabaseError) {
          console.warn('[Auth] Demo login: Supabase error, using local demo:', supabaseError.message);
          // Fall through to local demo mode
        }
      }
      
      // Fallback to local demo mode if Supabase auth fails
      console.log('[Auth] Demo login: Using local demo mode (no Supabase or auth failed)');
      const demoUser = {
        id: 'demo-user-' + Date.now(),
        email: demoEmail,
        fullName: role === USER_ROLES.ADMIN ? 'Admin User' : 
                  role === USER_ROLES.AUTHORITY ? 'Authority User' : 
                  role === USER_ROLES.EMERGENCY_SERVICES ? 'Emergency Services' : 'Demo Citizen',
        role,
        phone: '+40700000000',
        createdAt: new Date().toISOString(),
        emailConfirmedAt: new Date().toISOString(),
        isDemo: true,
      };

      setUser(demoUser);
      setEmailVerified(true);
      checkUserRole(demoUser);
      await saveUserData(demoUser);

      return { success: true, user: demoUser };
    } catch (error) {
      console.error('[Auth] Demo login error:', error);
      setAuthError(error.message);
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  }, []);

  // Clear auth error
  const clearError = useCallback(() => {
    setAuthError(null);
  }, []);

  const value = {
    // State
    user,
    profile,
    session,
    loading,
    isAdmin,
    isAuthority,
    isAuthenticated: !!user,
    emailVerified,
    authError,
    isDemoMode: DEMO_MODE || user?.isDemo,
    
    // Auth functions
    login,
    loginWithOTP,
    verifyOTPCode,
    register,
    logout,
    requestPasswordReset,
    changePassword,
    updateProfile,
    resendVerification,
    demoLogin,
    refreshAuth: initializeAuth,
    clearError,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
