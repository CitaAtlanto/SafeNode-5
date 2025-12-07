/**
 * SWARMNODE Network Context
 * Provides network status and mesh networking throughout the app
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import NetInfo from '@react-native-community/netinfo';
import {
  initializeMeshNetwork,
  addMeshListener,
  sendDirectMessage,
  broadcastMessage,
  broadcastAlert,
  getConnectedPeers,
  getPeerCount,
  isMeshActive,
  shutdownMeshNetwork,
} from '../services/meshNetwork';
import { showMeshNotification } from '../services/notificationService';
import { NETWORK_STATUS } from '../utils/constants';

const NetworkContext = createContext({});

export const useNetwork = () => {
  const context = useContext(NetworkContext);
  if (!context) {
    throw new Error('useNetwork must be used within a NetworkProvider');
  }
  return context;
};

export const NetworkProvider = ({ children }) => {
  const [isOnline, setIsOnline] = useState(true);
  const [networkType, setNetworkType] = useState(null);
  const [networkStatus, setNetworkStatus] = useState(NETWORK_STATUS.CONNECTING);
  const [meshInitialized, setMeshInitialized] = useState(false);
  const [meshPeers, setMeshPeers] = useState([]);
  const [meshDeviceId, setMeshDeviceId] = useState(null);
  const [lastOnlineTime, setLastOnlineTime] = useState(null);
  const [meshMessages, setMeshMessages] = useState([]);

  // Initialize network monitoring
  useEffect(() => {
    const unsubscribeNetInfo = NetInfo.addEventListener(handleNetworkChange);
    
    // Initial check
    NetInfo.fetch().then(handleNetworkChange);

    return () => {
      unsubscribeNetInfo();
      shutdownMeshNetwork();
    };
  }, []);

  // Initialize mesh network when going offline OR on app start (for local mesh)
  useEffect(() => {
    // Initialize mesh network if:
    // 1. We're offline, OR
    // 2. We want mesh to work even when online (for local Bluetooth mesh)
    // Mesh network can work alongside internet connection for local peer-to-peer communication
    if (!meshInitialized) {
      // Small delay to ensure app is fully loaded
      const timer = setTimeout(() => {
        initMesh();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [meshInitialized]);

  const handleNetworkChange = (state) => {
    const wasOnline = isOnline;
    const nowOnline = state.isConnected && state.isInternetReachable !== false;

    setIsOnline(nowOnline);
    setNetworkType(state.type);

    if (nowOnline) {
      setNetworkStatus(NETWORK_STATUS.ONLINE);
      if (!wasOnline) {
        setLastOnlineTime(Date.now());
        console.log('[Network] Back online');
      }
    } else {
      if (meshInitialized && isMeshActive()) {
        setNetworkStatus(NETWORK_STATUS.MESH);
      } else {
        setNetworkStatus(NETWORK_STATUS.OFFLINE);
      }
      console.log('[Network] Went offline');
    }
  };

  const initMesh = async () => {
    try {
      console.log('[Network] Initializing mesh network...');
      const result = await initializeMeshNetwork();
      
      if (result.success) {
        setMeshInitialized(true);
        setMeshDeviceId(result.deviceId);
        
        // Listen for mesh events
        addMeshListener(handleMeshEvent);
        
        setNetworkStatus(NETWORK_STATUS.MESH);
        console.log('[Network] Mesh network initialized');
      }
    } catch (error) {
      console.error('[Network] Mesh initialization error:', error);
    }
  };

  const handleMeshEvent = async (event) => {
    console.log('[Network] Mesh event:', event.event);

    switch (event.event) {
      case 'peer_connected':
        setMeshPeers(getConnectedPeers());
        break;
      
      case 'peer_disconnected':
        setMeshPeers(getConnectedPeers());
        break;
      
      case 'alert_received':
        // Handle incoming alert
        setMeshMessages(prev => [...prev, { type: 'alert', ...event.data }]);
        await showMeshNotification('alert_received', event.data);
        break;
      
      case 'message_received':
        setMeshMessages(prev => [...prev, { type: 'message', ...event.data }]);
        await showMeshNotification('message_received', event.data);
        break;
      
      case 'broadcast_received':
        setMeshMessages(prev => [...prev, { type: 'broadcast', ...event.data }]);
        break;
      
      case 'marker_update_received':
        // Will be handled by MapDataContext
        break;
      
      case 'location_update_received':
        // Will be handled by MapDataContext
        break;
      
      default:
        console.log('[Network] Unknown mesh event:', event.event);
    }
  };

  // Send direct message via mesh
  const sendMeshMessage = useCallback(async (peerId, content) => {
    if (!meshInitialized) {
      await initMesh();
    }
    return await sendDirectMessage(peerId, content);
  }, [meshInitialized]);

  // Broadcast message via mesh
  const broadcastMeshMessage = useCallback(async (content) => {
    if (!meshInitialized) {
      await initMesh();
    }
    return await broadcastMessage(content);
  }, [meshInitialized]);

  // Broadcast alert via mesh
  const broadcastMeshAlert = useCallback(async (alertData) => {
    if (!meshInitialized) {
      await initMesh();
    }
    return await broadcastAlert(alertData);
  }, [meshInitialized]);

  // Check if we can send data (either online or mesh)
  const canSendData = useCallback(() => {
    return isOnline || (meshInitialized && getPeerCount() > 0);
  }, [isOnline, meshInitialized]);

  // Get the best send method
  const getBestSendMethod = useCallback(() => {
    if (isOnline) return 'online';
    if (meshInitialized && getPeerCount() > 0) return 'mesh';
    return 'queue';
  }, [isOnline, meshInitialized]);

  // Force mesh initialization
  const forceMeshInit = useCallback(async () => {
    if (!meshInitialized) {
      await initMesh();
    }
  }, [meshInitialized]);

  // Clear mesh messages
  const clearMeshMessages = useCallback(() => {
    setMeshMessages([]);
  }, []);

  const value = {
    // Network status
    isOnline,
    networkType,
    networkStatus,
    lastOnlineTime,
    
    // Mesh status
    meshInitialized,
    meshPeers,
    meshPeerCount: meshPeers.length,
    meshDeviceId,
    meshMessages,
    isMeshActive: meshInitialized && meshPeers.length > 0,
    
    // Actions
    sendMeshMessage,
    broadcastMeshMessage,
    broadcastMeshAlert,
    canSendData,
    getBestSendMethod,
    forceMeshInit,
    clearMeshMessages,
    
    // Helpers
    getStatusText: () => {
      switch (networkStatus) {
        case NETWORK_STATUS.ONLINE:
          return 'Online';
        case NETWORK_STATUS.MESH:
          return `Mesh (${meshPeers.length} peers)`;
        case NETWORK_STATUS.OFFLINE:
          return 'Offline';
        case NETWORK_STATUS.CONNECTING:
          return 'Connecting...';
        default:
          return 'Unknown';
      }
    },
    
    getStatusColor: () => {
      switch (networkStatus) {
        case NETWORK_STATUS.ONLINE:
          return '#00FF00';
        case NETWORK_STATUS.MESH:
          return '#FF6600';
        case NETWORK_STATUS.OFFLINE:
          return '#FF0000';
        case NETWORK_STATUS.CONNECTING:
          return '#FFFF00';
        default:
          return '#808080';
      }
    },
  };

  return (
    <NetworkContext.Provider value={value}>
      {children}
    </NetworkContext.Provider>
  );
};

export default NetworkContext;

