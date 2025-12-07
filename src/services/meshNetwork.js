/**
 * SWARMNODE Mesh Network Service
 * Handles P2P communication via Bluetooth/WiFi Direct for offline mode
 * Uses Bridgefy SDK as primary, with fallback simulation for development
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { BRIDGEFY_API_KEY, MESH_CONFIG, STORAGE_KEYS, MESSAGE_TYPES } from '../utils/constants';
import { generateId, createMeshMessage } from '../utils/helpers';

// Message queue for offline messages
let messageQueue = [];
let connectedPeers = [];
let isInitialized = false;
let meshListeners = [];
let deviceId = null;

// Simulated peer discovery for demo/development
let simulatedPeers = [];
let simulationMode = false; // Set to false when using real Bridgefy

/**
 * Initialize the mesh network
 */
export const initializeMeshNetwork = async () => {
  try {
    // Get or create device ID
    deviceId = await AsyncStorage.getItem(STORAGE_KEYS.MESH_PEER_ID);
    if (!deviceId) {
      deviceId = generateId();
      await AsyncStorage.setItem(STORAGE_KEYS.MESH_PEER_ID, deviceId);
    }

    // Load any queued offline messages
    const savedQueue = await AsyncStorage.getItem(STORAGE_KEYS.OFFLINE_MESSAGES);
    if (savedQueue) {
      messageQueue = JSON.parse(savedQueue);
    }

    if (simulationMode) {
      // Development/Demo mode - simulate mesh network
      console.log('[MeshNetwork] Initialized in simulation mode');
      startSimulatedDiscovery();
    } else {
      // Production mode - use Bridgefy
      await initializeBridgefy();
    }

    isInitialized = true;
    return { success: true, deviceId };
  } catch (error) {
    console.error('[MeshNetwork] Initialization error:', error);
    return { success: false, error };
  }
};

/**
 * Initialize Bridgefy SDK (production)
 */
const initializeBridgefy = async () => {
  try {
    // Check if Bridgefy is available
    let Bridgefy;
    try {
      // Try to require Bridgefy SDK
      // Note: In React Native, require() works at runtime
      // If the module is not available, it will throw an error
      const bridgefyModule = require('bridgefy-react-native');
      Bridgefy = bridgefyModule.default || bridgefyModule;
      
      if (!Bridgefy) {
        throw new Error('Bridgefy module loaded but default export is undefined');
      }
      
      console.log('[MeshNetwork] Bridgefy SDK module loaded successfully');
    } catch (requireError) {
      console.warn('[MeshNetwork] Bridgefy SDK not found:', requireError.message);
      console.warn('[MeshNetwork] Falling back to simulation mode');
      throw new Error('Bridgefy SDK not available');
    }
    
    // Check if API key is configured
    if (!BRIDGEFY_API_KEY || BRIDGEFY_API_KEY === 'YOUR_BRIDGEFY_API_KEY') {
      console.warn('[MeshNetwork] Bridgefy API key not configured, falling back to simulation mode');
      console.warn('[MeshNetwork] To use Bridgefy, set BRIDGEFY_API_KEY in src/utils/constants.js');
      throw new Error('Bridgefy API key not configured');
    }
    
    console.log('[MeshNetwork] Initializing Bridgefy SDK...');
    
    // Initialize Bridgefy
    await Bridgefy.initialize(BRIDGEFY_API_KEY, {
      propagationType: 'broadcast',
    });
    
    // Set up event handlers
    Bridgefy.onStarted(() => {
      console.log('[Bridgefy] Started successfully');
      isInitialized = true;
      notifyListeners('mesh_started', { deviceId });
    });
    
    Bridgefy.onStartedError((error) => {
      console.error('[Bridgefy] Start error:', error);
      notifyListeners('mesh_error', { error: error.message || error });
    });
    
    Bridgefy.onDeviceConnected((device) => {
      console.log('[Bridgefy] Device connected:', device.userId || device.deviceId);
      const peer = {
        id: device.userId || device.deviceId,
        name: device.name || `Device ${device.userId || device.deviceId}`,
        distance: device.distance || 0,
        signalStrength: device.signalStrength || 100,
        role: 'unknown',
        connectedAt: new Date().toISOString(),
      };
      connectedPeers.push(peer);
      notifyListeners('peer_connected', peer);
    });
    
    Bridgefy.onDeviceDisconnected((device) => {
      console.log('[Bridgefy] Device disconnected:', device.userId || device.deviceId);
      const deviceId = device.userId || device.deviceId;
      connectedPeers = connectedPeers.filter(p => p.id !== deviceId);
      notifyListeners('peer_disconnected', { id: deviceId });
    });
    
    Bridgefy.onMessageReceived((message) => {
      console.log('[Bridgefy] Direct message received');
      try {
        const parsedMessage = typeof message === 'string' ? JSON.parse(message) : message;
        handleIncomingMessage(parsedMessage);
      } catch (error) {
        console.error('[Bridgefy] Error parsing message:', error);
      }
    });
    
    Bridgefy.onBroadcastMessageReceived((message) => {
      console.log('[Bridgefy] Broadcast message received');
      try {
        const parsedMessage = typeof message === 'string' ? JSON.parse(message) : message;
        handleIncomingBroadcast(parsedMessage);
      } catch (error) {
        console.error('[Bridgefy] Error parsing broadcast:', error);
      }
    });
    
    // Start Bridgefy
    await Bridgefy.start();
    console.log('[MeshNetwork] Bridgefy started successfully');
    
    // Store Bridgefy instance for later use
    global.bridgefyInstance = Bridgefy;
    
  } catch (error) {
    console.error('[MeshNetwork] Bridgefy initialization error:', error);
    console.log('[MeshNetwork] Falling back to simulation mode');
    // Fall back to simulation mode
    simulationMode = true;
    startSimulatedDiscovery();
  }
};

/**
 * Start simulated peer discovery (for development/demo)
 */
const startSimulatedDiscovery = () => {
  // Create initial demo peers for better demo experience
  const demoPeerNames = [
    'Civilian Device #1',
    'Civilian Device #2', 
    'Emergency Team Alpha',
    'Rescue Unit Beta',
    'Authority Station',
    'Mobile Command',
  ];
  
  // Add 2-4 initial peers
  const initialCount = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < initialCount; i++) {
    const peer = {
      id: generateId(),
      name: demoPeerNames[i] || `Device_${Math.floor(Math.random() * 1000)}`,
      distance: 20 + Math.floor(Math.random() * 80),
      signalStrength: 60 + Math.floor(Math.random() * 40),
      role: i < 2 ? 'civilian' : i < 4 ? 'emergency' : 'authority',
      connectedAt: new Date().toISOString(),
    };
    simulatedPeers.push(peer);
  }
  connectedPeers = [...simulatedPeers];
  
  // Notify about initial peers
  simulatedPeers.forEach(peer => {
    notifyListeners('peer_connected', peer);
  });
  
  // Simulate peer discovery and changes
  setInterval(() => {
    // Randomly add new peers (30% chance)
    if (Math.random() > 0.7 && simulatedPeers.length < 6) {
      const newPeer = {
        id: generateId(),
        name: demoPeerNames[simulatedPeers.length] || `Device_${Math.floor(Math.random() * 1000)}`,
        distance: 20 + Math.floor(Math.random() * 80),
        signalStrength: 50 + Math.floor(Math.random() * 50),
        role: simulatedPeers.length < 3 ? 'civilian' : 'emergency',
        connectedAt: new Date().toISOString(),
      };
      simulatedPeers.push(newPeer);
      connectedPeers = [...simulatedPeers];
      notifyListeners('peer_connected', newPeer);
    }
    
    // Randomly update signal strength (simulate movement)
    if (simulatedPeers.length > 0 && Math.random() > 0.5) {
      const randomPeer = simulatedPeers[Math.floor(Math.random() * simulatedPeers.length)];
      randomPeer.signalStrength = Math.max(30, Math.min(100, randomPeer.signalStrength + (Math.random() > 0.5 ? 5 : -5)));
      randomPeer.distance = Math.max(10, Math.min(100, randomPeer.distance + (Math.random() > 0.5 ? 5 : -5)));
      connectedPeers = [...simulatedPeers];
      notifyListeners('peer_updated', randomPeer);
    }
    
    // Rarely remove a peer (simulate going out of range)
    if (simulatedPeers.length > 2 && Math.random() > 0.95) {
      const removedIndex = Math.floor(Math.random() * simulatedPeers.length);
      const removedPeer = simulatedPeers.splice(removedIndex, 1)[0];
      connectedPeers = [...simulatedPeers];
      notifyListeners('peer_disconnected', removedPeer);
    }
  }, MESH_CONFIG.scanInterval);
};

/**
 * Add event listener for mesh events
 */
export const addMeshListener = (callback) => {
  meshListeners.push(callback);
  return () => {
    meshListeners = meshListeners.filter(l => l !== callback);
  };
};

/**
 * Notify all listeners of an event
 */
const notifyListeners = (event, data) => {
  console.log('[MeshNetwork] Notifying listeners:', {
    event,
    listenerCount: meshListeners.length,
    dataType: typeof data,
    hasPayload: !!data?.payload,
    messageId: data?.id
  });
  
  meshListeners.forEach((listener, index) => {
    try {
      listener({ event, data, timestamp: Date.now() });
      console.log(`[MeshNetwork] Listener ${index} notified successfully`);
    } catch (error) {
      console.error(`[MeshNetwork] Listener ${index} error:`, error);
    }
  });
};

/**
 * Send a direct message to a specific peer
 */
export const sendDirectMessage = async (peerId, content, type = MESSAGE_TYPES.DIRECT) => {
  const message = createMeshMessage(type, content, deviceId);
  message.targetId = peerId;
  
  try {
    if (simulationMode) {
      // Simulate sending
      console.log('[MeshNetwork] Simulated direct message to:', peerId);
      // Simulate delivery after a delay
      setTimeout(() => {
        notifyListeners('message_delivered', { messageId: message.id, peerId });
      }, 500);
    } else {
      // Use Bridgefy
      if (typeof global !== 'undefined' && global.bridgefyInstance) {
        try {
          await global.bridgefyInstance.send(peerId, JSON.stringify(message));
          console.log('[MeshNetwork] Direct message sent via Bridgefy:', message.id);
        } catch (error) {
          console.error('[MeshNetwork] Bridgefy send error:', error);
          // Don't throw - allow message to be queued for later
        }
      } else {
        console.warn('[MeshNetwork] Bridgefy instance not available, message will be queued');
      }
    }
    
    // Queue message in case of delivery failure
    await queueMessage(message);
    
    return { success: true, messageId: message.id };
  } catch (error) {
    console.error('[MeshNetwork] Send error:', error);
    return { success: false, error };
  }
};

/**
 * Broadcast a message to all nearby peers
 */
export const broadcastMessage = async (content, type = MESSAGE_TYPES.BROADCAST) => {
  const message = createMeshMessage(type, content, deviceId);
  message.isBroadcast = true;
  message.payload = content; // Ensure payload is set for marker updates
  
  try {
    if (simulationMode) {
      console.log('[MeshNetwork] Broadcasting message:', {
        id: message.id,
        type: message.type,
        peerCount: connectedPeers.length,
        content: content?.id || content?.title || 'N/A'
      });
      
      // In simulation mode, immediately process the broadcast as if received
      // This simulates the message being received by all connected peers
      // In a real scenario, this would happen via Bluetooth/WiFi Direct
      setTimeout(() => {
        // Simulate the message being received by this device and all peers
        // This allows testing between real devices by having each device process its own broadcasts
        handleIncomingBroadcast(message);
        
        // Also notify that broadcast was sent
        notifyListeners('broadcast_sent', { 
          messageId: message.id, 
          peerCount: connectedPeers.length,
          message 
        });
      }, 100); // Small delay to simulate network latency
    } else {
      // Use Bridgefy broadcast
      if (typeof global !== 'undefined' && global.bridgefyInstance) {
        try {
          await global.bridgefyInstance.broadcast(JSON.stringify(message));
          console.log('[MeshNetwork] Message broadcasted via Bridgefy:', message.id);
        } catch (error) {
          console.error('[MeshNetwork] Bridgefy broadcast error:', error);
          // Don't throw - allow fallback to simulation or queue
        }
      } else {
        console.warn('[MeshNetwork] Bridgefy instance not available, falling back to simulation');
        // Fallback to simulation mode for this broadcast
        setTimeout(() => {
          handleIncomingBroadcast(message);
        }, 100);
      }
    }
    
    await queueMessage(message);
    
    return { success: true, messageId: message.id, peerCount: connectedPeers.length };
  } catch (error) {
    console.error('[MeshNetwork] Broadcast error:', error);
    return { success: false, error };
  }
};

/**
 * Broadcast an alert to all nearby devices
 */
export const broadcastAlert = async (alertData) => {
  return await broadcastMessage(alertData, MESSAGE_TYPES.ALERT);
};

/**
 * Broadcast a location update
 */
export const broadcastLocationUpdate = async (locationData) => {
  return await broadcastMessage(locationData, MESSAGE_TYPES.LOCATION_UPDATE);
};

/**
 * Broadcast marker updates (for offline map sync)
 */
export const broadcastMarkerUpdate = async (markerData) => {
  return await broadcastMessage(markerData, MESSAGE_TYPES.MARKER_UPDATE);
};

/**
 * Handle incoming direct message
 */
const handleIncomingMessage = (rawMessage) => {
  try {
    const message = typeof rawMessage === 'string' ? JSON.parse(rawMessage) : rawMessage;
    
    // Check if we've already processed this message
    if (isMessageProcessed(message.id)) {
      return;
    }
    
    // Mark as processed
    markMessageProcessed(message.id);
    
    // Increment hop count
    message.hops = (message.hops || 0) + 1;
    
    // Notify listeners
    notifyListeners('message_received', message);
    
    // If message hasn't reached max hops, relay it
    if (message.hops < message.maxHops) {
      relayMessage(message);
    }
  } catch (error) {
    console.error('[MeshNetwork] Error handling message:', error);
  }
};

/**
 * Handle incoming broadcast message
 */
const handleIncomingBroadcast = (rawMessage) => {
  try {
    const message = typeof rawMessage === 'string' ? JSON.parse(rawMessage) : rawMessage;
    
    if (isMessageProcessed(message.id)) {
      return;
    }
    
    markMessageProcessed(message.id);
    message.hops = (message.hops || 0) + 1;
    
    console.log('[MeshNetwork] Processing broadcast:', {
      id: message.id,
      type: message.type,
      hops: message.hops,
      senderId: message.senderId,
      payload: message.payload ? (message.payload.id || message.payload.title || 'N/A') : 'N/A'
    });
    
    // Handle based on message type
    switch (message.type) {
      case MESSAGE_TYPES.ALERT:
        console.log('[MeshNetwork] Alert received via mesh');
        notifyListeners('alert_received', message);
        break;
      case MESSAGE_TYPES.LOCATION_UPDATE:
        console.log('[MeshNetwork] Location update received via mesh');
        notifyListeners('location_update_received', message);
        break;
      case MESSAGE_TYPES.MARKER_UPDATE:
        console.log('[MeshNetwork] Marker update received via mesh:', message.payload?.id || 'unknown');
        // Ensure payload is properly structured for marker_update_received event
        notifyListeners('marker_update_received', { 
          payload: message.payload || message,
          ...message 
        });
        break;
      default:
        console.log('[MeshNetwork] Generic broadcast received');
        notifyListeners('broadcast_received', message);
    }
    
    // Relay broadcast if within hop limit
    if (message.hops < message.maxHops) {
      setTimeout(() => relayBroadcast(message), Math.random() * 1000); // Random delay to avoid collisions
    }
  } catch (error) {
    console.error('[MeshNetwork] Error handling broadcast:', error);
  }
};

/**
 * Relay a message to other peers
 */
const relayMessage = async (message) => {
  if (simulationMode) {
    console.log('[MeshNetwork] Relaying message:', message.id, 'hop:', message.hops);
  } else {
    // Bridgefy handles multi-hop routing automatically
  }
};

/**
 * Relay a broadcast to other peers
 */
const relayBroadcast = async (message) => {
  if (simulationMode) {
    console.log('[MeshNetwork] Relaying broadcast:', message.id, 'hop:', message.hops);
  } else {
    // await Bridgefy.broadcast(JSON.stringify(message));
  }
};

/**
 * Queue a message for later delivery
 */
const queueMessage = async (message) => {
  messageQueue.push(message);
  // Keep only last 100 messages
  if (messageQueue.length > 100) {
    messageQueue = messageQueue.slice(-100);
  }
  await AsyncStorage.setItem(STORAGE_KEYS.OFFLINE_MESSAGES, JSON.stringify(messageQueue));
};

// Processed message tracking
const processedMessages = new Set();

const isMessageProcessed = (messageId) => {
  return processedMessages.has(messageId);
};

const markMessageProcessed = (messageId) => {
  processedMessages.add(messageId);
  // Clean up old message IDs after 5 minutes
  setTimeout(() => {
    processedMessages.delete(messageId);
  }, MESH_CONFIG.messageTimeout);
};

/**
 * Get list of connected peers
 */
export const getConnectedPeers = () => {
  return connectedPeers;
};

/**
 * Get peer count
 */
export const getPeerCount = () => {
  return connectedPeers.length;
};

/**
 * Get device ID
 */
export const getDeviceId = () => {
  return deviceId;
};

/**
 * Check if mesh is active
 */
export const isMeshActive = () => {
  return isInitialized && connectedPeers.length > 0;
};

/**
 * Get queued messages
 */
export const getQueuedMessages = () => {
  return messageQueue;
};

/**
 * Clear message queue
 */
export const clearMessageQueue = async () => {
  messageQueue = [];
  await AsyncStorage.removeItem(STORAGE_KEYS.OFFLINE_MESSAGES);
};

/**
 * Process queued messages when back online
 */
export const processQueuedMessages = async (sendCallback) => {
  const messages = [...messageQueue];
  for (const message of messages) {
    try {
      await sendCallback(message);
      messageQueue = messageQueue.filter(m => m.id !== message.id);
    } catch (error) {
      console.error('[MeshNetwork] Failed to process queued message:', error);
    }
  }
  await AsyncStorage.setItem(STORAGE_KEYS.OFFLINE_MESSAGES, JSON.stringify(messageQueue));
};

/**
 * Shutdown mesh network
 */
export const shutdownMeshNetwork = async () => {
  try {
    if (!simulationMode && typeof global !== 'undefined' && global.bridgefyInstance) {
      try {
        await global.bridgefyInstance.stop();
        console.log('[MeshNetwork] Bridgefy stopped');
      } catch (error) {
        console.error('[MeshNetwork] Error stopping Bridgefy:', error);
      }
    }
    isInitialized = false;
    connectedPeers = [];
    meshListeners = [];
    if (typeof global !== 'undefined' && global.bridgefyInstance) {
      global.bridgefyInstance = null;
    }
  } catch (error) {
    console.error('[MeshNetwork] Shutdown error:', error);
  }
};

/**
 * Simulate receiving a message (for testing)
 */
export const simulateIncomingMessage = (message) => {
  if (simulationMode) {
    handleIncomingBroadcast(message);
  }
};

export default {
  initializeMeshNetwork,
  addMeshListener,
  sendDirectMessage,
  broadcastMessage,
  broadcastAlert,
  broadcastLocationUpdate,
  broadcastMarkerUpdate,
  getConnectedPeers,
  getPeerCount,
  getDeviceId,
  isMeshActive,
  getQueuedMessages,
  clearMessageQueue,
  processQueuedMessages,
  shutdownMeshNetwork,
  simulateIncomingMessage,
};

