/**
 * SWARMNODE Chat Message Component
 * Displays chat messages with sender/receiver styling
 */

import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import Animated, { FadeIn, SlideInLeft, SlideInRight } from 'react-native-reanimated';
import Colors from '../utils/colors';
import { formatTimestamp } from '../utils/helpers';

const ChatMessage = ({
  message,
  isOwnMessage = false,
  showAvatar = true,
  showTimestamp = true,
  animated = true,
  index = 0,
}) => {
  const isFromAuthority = message.senderRole === 'authority' || message.senderRole === 'admin';

  const enteringAnimation = animated
    ? isOwnMessage
      ? SlideInRight.delay(index * 50).duration(200)
      : SlideInLeft.delay(index * 50).duration(200)
    : undefined;

  return (
    <Animated.View
      entering={enteringAnimation}
      style={[
        styles.container,
        isOwnMessage ? styles.containerRight : styles.containerLeft,
      ]}
    >
      {/* Avatar */}
      {showAvatar && !isOwnMessage && (
        <View style={[styles.avatar, isFromAuthority && styles.avatarAuthority]}>
          <Text style={styles.avatarText}>
            {isFromAuthority ? '👮' : message.senderName?.[0]?.toUpperCase() || '?'}
          </Text>
        </View>
      )}

      <View style={styles.messageContainer}>
        {/* Sender name for group chats or authority messages */}
        {!isOwnMessage && message.senderName && (
          <Text style={[styles.senderName, isFromAuthority && styles.senderNameAuthority]}>
            {message.senderName}
            {isFromAuthority && ' • Authority'}
          </Text>
        )}

        {/* Message bubble */}
        <View
          style={[
            styles.bubble,
            isOwnMessage ? styles.bubbleOwn : styles.bubbleOther,
            isFromAuthority && !isOwnMessage && styles.bubbleAuthority,
          ]}
        >
          {/* Image if present */}
          {message.image && (
            <Image
              source={{ uri: message.image }}
              style={styles.messageImage}
              resizeMode="cover"
            />
          )}

          {/* Message text */}
          <Text
            style={[
              styles.messageText,
              isOwnMessage ? styles.messageTextOwn : styles.messageTextOther,
            ]}
          >
            {message.content || message.text}
          </Text>

          {/* Mesh indicator */}
          {message.viaMesh && (
            <View style={styles.meshIndicator}>
              <Text style={styles.meshText}>📡 via mesh</Text>
            </View>
          )}
        </View>

        {/* Timestamp and status */}
        {showTimestamp && (
          <View style={[styles.meta, isOwnMessage && styles.metaRight]}>
            <Text style={styles.timestamp}>
              {formatTimestamp(message.created_at || message.timestamp)}
            </Text>
            {isOwnMessage && (
              <Text style={styles.status}>
                {message.synced === false ? '⏳' : message.read ? '✓✓' : '✓'}
              </Text>
            )}
          </View>
        )}
      </View>

      {/* Own avatar on right */}
      {showAvatar && isOwnMessage && (
        <View style={[styles.avatar, styles.avatarOwn]}>
          <Text style={styles.avatarText}>
            {message.senderName?.[0]?.toUpperCase() || 'Y'}
          </Text>
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    marginVertical: 4,
    marginHorizontal: 12,
    alignItems: 'flex-end',
  },
  containerLeft: {
    justifyContent: 'flex-start',
  },
  containerRight: {
    justifyContent: 'flex-end',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.backgroundLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 8,
  },
  avatarOwn: {
    backgroundColor: Colors.accent,
  },
  avatarAuthority: {
    backgroundColor: Colors.warning,
  },
  avatarText: {
    fontSize: 14,
    color: Colors.textPrimary,
  },
  messageContainer: {
    maxWidth: '75%',
  },
  senderName: {
    color: Colors.textSecondary,
    fontSize: 11,
    marginBottom: 2,
    marginLeft: 8,
  },
  senderNameAuthority: {
    color: Colors.warning,
    fontWeight: '600',
  },
  bubble: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: '100%',
  },
  bubbleOwn: {
    backgroundColor: Colors.accent,
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: Colors.backgroundCard,
    borderBottomLeftRadius: 4,
  },
  bubbleAuthority: {
    backgroundColor: Colors.backgroundLight,
    borderWidth: 1,
    borderColor: Colors.warning,
  },
  messageImage: {
    width: 200,
    height: 150,
    borderRadius: 8,
    marginBottom: 8,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
  },
  messageTextOwn: {
    color: Colors.textDark,
  },
  messageTextOther: {
    color: Colors.textPrimary,
  },
  meshIndicator: {
    marginTop: 6,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  meshText: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginLeft: 8,
  },
  metaRight: {
    justifyContent: 'flex-end',
    marginRight: 8,
    marginLeft: 0,
  },
  timestamp: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  status: {
    fontSize: 10,
    color: Colors.safe,
    marginLeft: 4,
  },
});

export default ChatMessage;

