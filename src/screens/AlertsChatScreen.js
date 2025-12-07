/**
 * SWARMNODE Alerts & Chat Screen
 * Emergency alerts and messaging with authorities
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Alert as RNAlert,
} from 'react-native';
import Animated, { FadeIn, SlideInUp } from 'react-native-reanimated';
import { useMapData } from '../context/MapDataContext';
import { useNetwork } from '../context/NetworkContext';
import { useAuth } from '../context/AuthContext';
import { AlertCard, ChatMessage, NetworkStatusBanner, UserHeader } from '../components';
import { sendMessage, fetchMessages, subscribeToMessages, getOrCreateUserConversation } from '../services/supabase';
import Colors from '../utils/colors';
import { ALERT_SEVERITY } from '../utils/constants';
import { generateId } from '../utils/helpers';

const AlertsChatScreen = ({ navigation }) => {
  const [activeTab, setActiveTab] = useState('alerts');
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [loading, setLoading] = useState(false);
  
  const flatListRef = useRef(null);
  const { alerts } = useMapData();
  const { isOnline, sendMeshMessage, meshMessages, meshPeers } = useNetwork();
  const { user, isAuthenticated, isDemoMode } = useAuth();

  // Load messages when switching to chat tab
  useEffect(() => {
    if (activeTab === 'chat' && isAuthenticated) {
      loadMessages();
    }
  }, [activeTab, isAuthenticated]);

  // Subscribe to real-time messages
  useEffect(() => {
    if (!isOnline || !user || !conversationId) return;

    const unsubscribe = subscribeToMessages(conversationId, (newMsg) => {
      setMessages(prev => [...prev, newMsg]);
      scrollToBottom();
    });

    return () => {
      if (unsubscribe) {
        unsubscribe.unsubscribe();
      }
    };
  }, [isOnline, user, conversationId]);

  // Handle mesh messages
  useEffect(() => {
    const meshChatMessages = meshMessages
      .filter(m => m.type === 'message')
      .map(m => ({
        id: m.id,
        content: m.payload?.content || m.data?.content,
        senderId: m.senderId,
        senderName: 'Mesh User',
        timestamp: m.timestamp,
        viaMesh: true,
      }));
    
    if (meshChatMessages.length > 0) {
      setMessages(prev => {
        const newMsgs = meshChatMessages.filter(
          mm => !prev.some(p => p.id === mm.id)
        );
        return [...prev, ...newMsgs];
      });
    }
  }, [meshMessages]);

  const [conversationId, setConversationId] = useState(null);

  const loadMessages = async () => {
    if (!user) return;
    
    // Skip if demo user
    if (user.isDemo || isDemoMode) {
      console.log('[AlertsChatScreen] Demo user, skipping message load');
      setMessages([]);
      return;
    }
    
    setLoading(true);
    try {
      // Get or create conversation with proper UUID
      const conversation = await getOrCreateUserConversation(user.id);
      if (conversation?.id) {
        setConversationId(conversation.id);
        const msgs = await fetchMessages(conversation.id);
        setMessages(msgs || []);
      }
    } catch (error) {
      console.error('Failed to load messages:', error);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  const scrollToBottom = () => {
    if (flatListRef.current && messages.length > 0) {
      flatListRef.current.scrollToEnd({ animated: true });
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim()) return;

    const messageContent = newMessage.trim();
    setNewMessage('');

    const localMessage = {
      id: generateId(),
      content: messageContent,
      senderId: user?.id || 'anonymous',
      senderName: user?.fullName || 'You',
      created_at: new Date().toISOString(),
      synced: false,
      isDemo: isDemoMode,
    };

    // Add to local state immediately
    setMessages(prev => [...prev, localMessage]);
    scrollToBottom();

    try {
      // In demo mode, just keep messages locally
      if (isDemoMode) {
        setMessages(prev =>
          prev.map(m => m.id === localMessage.id ? { ...m, synced: true } : m)
        );
        return;
      }

      if (isOnline && user && !user.isDemo && !isDemoMode) {
        // Get or create conversation if needed
        if (!conversationId) {
          const conversation = await getOrCreateUserConversation(user.id);
          if (conversation?.id) {
            setConversationId(conversation.id);
          }
        }
        
        if (conversationId) {
          // Send via Supabase (only for real authenticated users)
          await sendMessage({
            content: messageContent,
            conversation_id: conversationId,
            sender_id: user.id,
          });
          
          // Mark as synced
          setMessages(prev =>
            prev.map(m => m.id === localMessage.id ? { ...m, synced: true } : m)
          );
        }
      } else if (meshPeers.length > 0) {
        // Send via mesh network
        await sendMeshMessage(meshPeers[0].id, {
          content: messageContent,
          type: 'chat',
        });
        
        // Mark as sent via mesh
        setMessages(prev =>
          prev.map(m => m.id === localMessage.id ? { ...m, viaMesh: true, synced: true } : m)
        );
      } else {
        // Offline mode - mark as queued
        setMessages(prev =>
          prev.map(m => m.id === localMessage.id ? { ...m, queued: true } : m)
        );
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      RNAlert.alert('Error', 'Failed to send message. It will be retried later.');
    }
  };

  const handleAlertPress = (alert) => {
    setSelectedAlert(alert);
  };

  const dismissAlert = (alert) => {
    // In a real app, this would mark the alert as read
    RNAlert.alert('Alert Dismissed', 'This alert has been marked as read.');
  };

  const renderAlertItem = ({ item, index }) => (
    <AlertCard
      alert={item}
      onPress={handleAlertPress}
      onDismiss={dismissAlert}
      animated={true}
      index={index}
    />
  );

  const renderMessageItem = ({ item, index }) => (
    <ChatMessage
      message={item}
      isOwnMessage={item.senderId === user?.id}
      showAvatar={true}
      animated={true}
      index={index}
    />
  );

  const sortedAlerts = [...alerts].sort((a, b) => {
    const severityOrder = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
    const aSev = severityOrder[a.severity] ?? 5;
    const bSev = severityOrder[b.severity] ?? 5;
    if (aSev !== bSev) return aSev - bSev;
    return new Date(b.created_at) - new Date(a.created_at);
  });

  return (
    <View style={styles.container}>
      <UserHeader />
      <NetworkStatusBanner />

      {/* Section Title */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>📢 Alerts & Messages</Text>
      </View>

      {/* Tab Switcher */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'alerts' && styles.tabActive]}
          onPress={() => setActiveTab('alerts')}
        >
          <Text style={[styles.tabText, activeTab === 'alerts' && styles.tabTextActive]}>
            🚨 Alerts
          </Text>
          {sortedAlerts.length > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{sortedAlerts.length}</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'chat' && styles.tabActive]}
          onPress={() => setActiveTab('chat')}
        >
          <Text style={[styles.tabText, activeTab === 'chat' && styles.tabTextActive]}>
            💬 Chat
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {activeTab === 'alerts' ? (
        <Animated.View entering={FadeIn} style={styles.content}>
          {sortedAlerts.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>✅</Text>
              <Text style={styles.emptyTitle}>No Active Alerts</Text>
              <Text style={styles.emptySubtitle}>
                You'll be notified when there are emergency alerts in your area.
              </Text>
            </View>
          ) : (
            <FlatList
              data={sortedAlerts}
              renderItem={renderAlertItem}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContainer}
              showsVerticalScrollIndicator={false}
            />
          )}
        </Animated.View>
      ) : (
        <KeyboardAvoidingView
          style={styles.content}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={100}
        >
          {!isAuthenticated ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🔒</Text>
              <Text style={styles.emptyTitle}>Login Required</Text>
              <Text style={styles.emptySubtitle}>
                Please login to chat with emergency authorities.
              </Text>
              <TouchableOpacity
                style={styles.loginButton}
                onPress={() => navigation.navigate('Login')}
              >
                <Text style={styles.loginButtonText}>Login</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <FlatList
                ref={flatListRef}
                data={messages}
                renderItem={renderMessageItem}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.messageList}
                showsVerticalScrollIndicator={false}
                onContentSizeChange={scrollToBottom}
                ListEmptyComponent={
                  <View style={styles.emptyChat}>
                    <Text style={styles.emptyChatText}>
                      👋 Send a message to emergency services
                    </Text>
                    {isDemoMode && (
                      <Text style={styles.demoNote}>
                        🎮 Demo mode - messages are stored locally only
                      </Text>
                    )}
                    {!isDemoMode && !isOnline && meshPeers.length > 0 && (
                      <Text style={styles.meshNote}>
                        📡 Messages will be sent via mesh network
                      </Text>
                    )}
                  </View>
                }
              />

              {/* Message Input */}
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  placeholder="Type a message..."
                  placeholderTextColor={Colors.textMuted}
                  value={newMessage}
                  onChangeText={setNewMessage}
                  multiline
                  maxLength={500}
                />
                <TouchableOpacity
                  style={[
                    styles.sendButton,
                    !newMessage.trim() && styles.sendButtonDisabled,
                  ]}
                  onPress={handleSendMessage}
                  disabled={!newMessage.trim()}
                >
                  <Text style={styles.sendButtonText}>➤</Text>
                </TouchableOpacity>
              </View>

              {/* Connection Status */}
              <View style={styles.connectionStatus}>
                <View
                  style={[
                    styles.connectionDot,
                    { backgroundColor: isOnline ? Colors.safe : meshPeers.length > 0 ? Colors.warning : Colors.danger },
                  ]}
                />
                <Text style={styles.connectionText}>
                  {isOnline
                    ? 'Connected to server'
                    : meshPeers.length > 0
                    ? `Mesh mode (${meshPeers.length} peer${meshPeers.length !== 1 ? 's' : ''})`
                    : 'Offline - messages will be queued'}
                </Text>
              </View>
            </>
          )}
        </KeyboardAvoidingView>
      )}

      {/* Alert Detail Modal */}
      <Modal
        visible={selectedAlert !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedAlert(null)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setSelectedAlert(null)}
        >
          <Animated.View
            entering={SlideInUp}
            style={styles.alertDetailModal}
          >
            {selectedAlert && (
              <>
                <View style={styles.alertDetailHeader}>
                  <Text style={styles.alertDetailTitle}>{selectedAlert.title}</Text>
                  <View
                    style={[
                      styles.severityIndicator,
                      { backgroundColor: Colors[selectedAlert.severity] || Colors.warning },
                    ]}
                  />
                </View>

                <Text style={styles.alertDetailMessage}>
                  {selectedAlert.message || selectedAlert.description}
                </Text>

                {selectedAlert.instructions && (
                  <View style={styles.instructionsContainer}>
                    <Text style={styles.instructionsTitle}>📋 Instructions:</Text>
                    <Text style={styles.instructionsText}>
                      {selectedAlert.instructions}
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={() => setSelectedAlert(null)}
                >
                  <Text style={styles.closeButtonText}>Close</Text>
                </TouchableOpacity>
              </>
            )}
          </Animated.View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  sectionHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sectionTitle: {
    color: Colors.textPrimary,
    fontSize: 20,
    fontWeight: 'bold',
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.backgroundCard,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tabActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  tabText: {
    color: Colors.textSecondary,
    fontSize: 15,
    fontWeight: '500',
  },
  tabTextActive: {
    color: Colors.textDark,
    fontWeight: '600',
  },
  badge: {
    backgroundColor: Colors.danger,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 6,
  },
  badgeText: {
    color: Colors.textPrimary,
    fontSize: 11,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
  },
  listContainer: {
    paddingVertical: 8,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    color: Colors.textPrimary,
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    color: Colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  loginButton: {
    marginTop: 24,
    backgroundColor: Colors.accent,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
  },
  loginButtonText: {
    color: Colors.textDark,
    fontSize: 16,
    fontWeight: '600',
  },
  messageList: {
    paddingVertical: 16,
    paddingBottom: 100,
  },
  emptyChat: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyChatText: {
    color: Colors.textSecondary,
    fontSize: 15,
  },
  meshNote: {
    color: Colors.warning,
    fontSize: 13,
    marginTop: 8,
  },
  demoNote: {
    color: Colors.accent,
    fontSize: 13,
    marginTop: 8,
    fontStyle: 'italic',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.backgroundCard,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  input: {
    flex: 1,
    backgroundColor: Colors.backgroundLight,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: Colors.textPrimary,
    fontSize: 15,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
  },
  sendButtonDisabled: {
    backgroundColor: Colors.disabled,
  },
  sendButtonText: {
    color: Colors.textDark,
    fontSize: 18,
    fontWeight: 'bold',
  },
  connectionStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    backgroundColor: Colors.backgroundCard,
  },
  connectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  connectionText: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.backgroundOverlay,
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertDetailModal: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 20,
    padding: 24,
    marginHorizontal: 24,
    maxWidth: 400,
    width: '90%',
  },
  alertDetailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  alertDetailTitle: {
    color: Colors.textPrimary,
    fontSize: 20,
    fontWeight: 'bold',
    flex: 1,
  },
  severityIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: 12,
  },
  alertDetailMessage: {
    color: Colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 20,
  },
  instructionsContainer: {
    backgroundColor: Colors.backgroundLight,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  instructionsTitle: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  instructionsText: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  closeButton: {
    backgroundColor: Colors.accent,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  closeButtonText: {
    color: Colors.textDark,
    fontSize: 16,
    fontWeight: '600',
  },
});

export default AlertsChatScreen;

