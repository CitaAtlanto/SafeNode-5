/**
 * SWARMNODE Admin Screen
 * Authority dashboard for managing markers, alerts, and broadcasts
 */

import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  Alert,
  Switch,
} from 'react-native';
import MapView, { Marker as MapMarker, PROVIDER_GOOGLE } from 'react-native-maps';
import Animated, { FadeIn, SlideInRight } from 'react-native-reanimated';
import { useMapData } from '../context/MapDataContext';
import { useNetwork } from '../context/NetworkContext';
import { useAuth } from '../context/AuthContext';
import useLocation from '../hooks/useLocation';
import { NetworkStatusBanner, UserHeader } from '../components';
import Colors from '../utils/colors';
import { MARKER_TYPES, MARKER_STATUS, ALERT_SEVERITY, ALERT_TYPES, MAP_CONFIG } from '../utils/constants';
import { getMarkerIcon, getAlertIcon } from '../utils/helpers';

const AdminScreen = ({ navigation }) => {
  const { markers, addMarker, editMarker, removeMarker, sendAlert, fetchPendingReports, handleAcceptIssue, handleRejectIssue, addAffectedArea, affectedAreas } = useMapData();
  const { isOnline, broadcastMeshAlert, meshPeerCount, meshPeers, meshDeviceId, isMeshActive, broadcastMeshMessage } = useNetwork();
  const { user, isAdmin, isAuthority, logout } = useAuth();
  const { location } = useLocation();
  const mapModalRef = useRef(null);

  const [activeSection, setActiveSection] = useState('overview');
  const [showMarkerModal, setShowMarkerModal] = useState(false);
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [showDisasterZoneModal, setShowDisasterZoneModal] = useState(false);
  const [editingMarker, setEditingMarker] = useState(null);
  const [alertsTab, setAlertsTab] = useState('send'); // 'send' or 'issues'
  const [pendingIssues, setPendingIssues] = useState([]);
  const [loadingIssues, setLoadingIssues] = useState(false);
  
  // Disaster zone form state
  const [disasterZoneForm, setDisasterZoneForm] = useState({
    title: '',
    description: '',
    latitude: '',
    longitude: '',
    epicenterRadius: '500',    // meters
    innerRadius: '1000',       // meters (light red)
    middleRadius: '2000',       // meters (orange)
    outerRadius: '5000',        // meters (yellow)
  });
  
  // Marker form state
  const [markerForm, setMarkerForm] = useState({
    title: '',
    description: '',
    type: MARKER_TYPES.SHELTER,
    latitude: '',
    longitude: '',
    status: MARKER_STATUS.ACTIVE,
  });

  // Map state for marker selection
  const [mapRegion, setMapRegion] = useState(null);
  const [selectedLocation, setSelectedLocation] = useState(null);

  // Alert form state
  const [alertForm, setAlertForm] = useState({
    title: '',
    message: '',
    type: ALERT_TYPES.GENERAL,
    severity: ALERT_SEVERITY.MEDIUM,
    location: '',
    instructions: '',
    broadcastToMesh: true,
  });

  // Check if user is authorized
  if (!isAdmin && !isAuthority) {
    return (
      <View style={styles.container}>
        <UserHeader />
        <NetworkStatusBanner />
        <View style={styles.unauthorized}>
          <Text style={styles.unauthorizedIcon}>🔒</Text>
          <Text style={styles.unauthorizedTitle}>Access Denied</Text>
          <Text style={styles.unauthorizedText}>
            This section is only available to authorized personnel.
          </Text>
          <TouchableOpacity
            style={styles.unauthorizedButton}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.unauthorizedButtonText}>Login as Authority</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Reset marker form
  const resetMarkerForm = () => {
    setMarkerForm({
      title: '',
      description: '',
      type: MARKER_TYPES.SHELTER,
      latitude: '',
      longitude: '',
      status: MARKER_STATUS.ACTIVE,
    });
    setEditingMarker(null);
    setSelectedLocation(null);
    setMapRegion(null);
  };

  // Initialize map region when modal opens
  useEffect(() => {
    if (showMarkerModal) {
      if (editingMarker) {
        // If editing, center on existing marker location
        const region = {
          latitude: editingMarker.latitude,
          longitude: editingMarker.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        };
        setMapRegion(region);
        setSelectedLocation({
          latitude: editingMarker.latitude,
          longitude: editingMarker.longitude,
        });
        setMarkerForm(prev => ({
          ...prev,
          latitude: String(editingMarker.latitude),
          longitude: String(editingMarker.longitude),
        }));
      } else if (location) {
        // If new marker, center on user location
        const region = {
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        };
        setMapRegion(region);
        setSelectedLocation({
          latitude: location.latitude,
          longitude: location.longitude,
        });
        setMarkerForm(prev => ({
          ...prev,
          latitude: String(location.latitude),
          longitude: String(location.longitude),
        }));
      } else {
        // Default to Bucharest
        const region = MAP_CONFIG.initialRegion;
        setMapRegion(region);
        setSelectedLocation({
          latitude: region.latitude,
          longitude: region.longitude,
        });
        setMarkerForm(prev => ({
          ...prev,
          latitude: String(region.latitude),
          longitude: String(region.longitude),
        }));
      }
    }
  }, [showMarkerModal, location, editingMarker]);

  // Handle map press to select location
  const handleMapPress = useCallback((event) => {
    const { coordinate } = event.nativeEvent;
    setSelectedLocation(coordinate);
    setMarkerForm(prev => ({
      ...prev,
      latitude: String(coordinate.latitude),
      longitude: String(coordinate.longitude),
    }));
  }, []);

  // Reset alert form
  const resetAlertForm = () => {
    setAlertForm({
      title: '',
      message: '',
      type: ALERT_TYPES.GENERAL,
      severity: ALERT_SEVERITY.MEDIUM,
      location: '',
      instructions: '',
      broadcastToMesh: true,
    });
  };

  // Handle marker submission
  const handleMarkerSubmit = async () => {
    if (!markerForm.title || !selectedLocation) {
      Alert.alert('Error', 'Please fill in title and select a location on the map');
      return;
    }

    const markerData = {
      title: markerForm.title,
      description: markerForm.description || '',
      type: markerForm.type,
      latitude: selectedLocation.latitude,
      longitude: selectedLocation.longitude,
      status: markerForm.status,
      created_by: user?.id,
    };

    let result;
    if (editingMarker) {
      result = await editMarker(editingMarker.id, markerData);
    } else {
      result = await addMarker(markerData);
    }

    if (result.success) {
      Alert.alert('Success', editingMarker ? 'Marker updated' : 'Marker added');
      setShowMarkerModal(false);
      resetMarkerForm();
    } else {
      Alert.alert('Error', result.error || 'Failed to save marker');
    }
  };

  // Handle alert submission
  const handleAlertSubmit = async () => {
    if (!alertForm.title || !alertForm.message) {
      Alert.alert('Error', 'Please fill in title and message');
      return;
    }

    const alertData = {
      ...alertForm,
      created_by: user?.id,
      created_at: new Date().toISOString(),
    };

    const result = await sendAlert(alertData);

    if (result.success) {
      // Broadcast via mesh if enabled
      if (alertForm.broadcastToMesh && meshPeerCount > 0) {
        await broadcastMeshAlert(result.alert);
      }
      
      Alert.alert('Success', 'Alert sent successfully');
      setShowAlertModal(false);
      resetAlertForm();
    } else {
      Alert.alert('Error', result.error || 'Failed to send alert');
    }
  };

  // Edit marker
  const handleEditMarker = (marker) => {
    setEditingMarker(marker);
    setMarkerForm({
      title: marker.title,
      description: marker.description || '',
      type: marker.type,
      latitude: String(marker.latitude),
      longitude: String(marker.longitude),
      status: marker.status,
    });
    setShowMarkerModal(true);
  };

  // Delete marker
  const handleDeleteMarker = (marker) => {
    Alert.alert(
      'Delete Marker',
      `Are you sure you want to delete "${marker.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const result = await removeMarker(marker.id);
            if (!result.success) {
              Alert.alert('Error', 'Failed to delete marker');
            }
          },
        },
      ]
    );
  };

  // Toggle marker status
  const handleToggleMarkerStatus = async (marker) => {
    const newStatus = marker.status === MARKER_STATUS.ACTIVE
      ? MARKER_STATUS.DISABLED
      : MARKER_STATUS.ACTIVE;
    
    await editMarker(marker.id, { status: newStatus });
  };

  // Handle disaster zone submission
  const handleDisasterZoneSubmit = async () => {
    if (!disasterZoneForm.title || !disasterZoneForm.latitude || !disasterZoneForm.longitude) {
      Alert.alert('Error', 'Please provide title and location');
      return;
    }

    const zoneData = {
      title: disasterZoneForm.title,
      description: disasterZoneForm.description || '',
      latitude: parseFloat(disasterZoneForm.latitude),
      longitude: parseFloat(disasterZoneForm.longitude),
      epicenterRadius: parseFloat(disasterZoneForm.epicenterRadius) || 500,
      innerRadius: parseFloat(disasterZoneForm.innerRadius) || 1000,
      middleRadius: parseFloat(disasterZoneForm.middleRadius) || 2000,
      outerRadius: parseFloat(disasterZoneForm.outerRadius) || 5000,
      severity: 'critical',
      active: true,
    };

    const result = await addAffectedArea(zoneData);

    if (result.success) {
      Alert.alert('Success', 'Disaster zone created successfully');
      setShowDisasterZoneModal(false);
      setDisasterZoneForm({
        title: '',
        description: '',
        latitude: '',
        longitude: '',
        epicenterRadius: '500',
        innerRadius: '1000',
        middleRadius: '2000',
        outerRadius: '5000',
      });
    } else {
      Alert.alert('Error', result.error || 'Failed to create disaster zone');
    }
  };

  // Load pending issues when alerts section is active
  useEffect(() => {
    if (activeSection === 'alerts' && alertsTab === 'issues') {
      loadPendingIssues();
    }
  }, [activeSection, alertsTab]);

  // Load pending issues
  const loadPendingIssues = async () => {
    setLoadingIssues(true);
    try {
      const issues = await fetchPendingReports();
      setPendingIssues(issues);
    } catch (error) {
      console.error('Error loading pending issues:', error);
      Alert.alert('Error', 'Failed to load pending issues');
    } finally {
      setLoadingIssues(false);
    }
  };

  // Handle accept issue
  const handleAcceptIssuePress = async (issue) => {
    Alert.alert(
      'Accept Issue',
      `Do you want to accept "${issue.title}"? It will appear on the map for everyone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Accept',
          onPress: async () => {
            const result = await handleAcceptIssue(issue.id, issue);
            if (result.success) {
              Alert.alert('Success', 'Issue accepted and added to map!');
              // Reload issues
              loadPendingIssues();
            } else {
              Alert.alert('Error', result.error || 'Failed to accept issue');
            }
          },
        },
      ]
    );
  };

  // Handle reject issue
  const handleRejectIssuePress = async (issue) => {
    Alert.alert(
      'Reject Issue',
      `Do you want to reject "${issue.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            const result = await handleRejectIssue(issue.id);
            if (result.success) {
              Alert.alert('Success', 'Issue rejected');
              // Reload issues
              loadPendingIssues();
            } else {
              Alert.alert('Error', result.error || 'Failed to reject issue');
            }
          },
        },
      ]
    );
  };

  // Marker type options
  const markerTypeOptions = Object.entries(MARKER_TYPES).map(([key, value]) => ({
    value,
    label: key.charAt(0) + key.slice(1).toLowerCase().replace('_', ' '),
    icon: getMarkerIcon(value),
  }));

  // Alert type options
  const alertTypeOptions = Object.entries(ALERT_TYPES).map(([key, value]) => ({
    value,
    label: key.charAt(0) + key.slice(1).toLowerCase().replace('_', ' '),
    icon: getAlertIcon(value),
  }));

  // Severity options
  const severityOptions = Object.entries(ALERT_SEVERITY).map(([key, value]) => ({
    value,
    label: key.charAt(0) + key.slice(1).toLowerCase(),
    color: Colors[value] || Colors.warning,
  }));

  return (
    <View style={styles.container}>
      <UserHeader />
      <NetworkStatusBanner />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>👮 Admin Dashboard</Text>
          <Text style={styles.headerSubtitle}>
            Manage markers, alerts, and broadcasts
          </Text>
        </View>
        <View style={styles.headerStats}>
          <Text style={styles.statText}>📍 {markers.length} markers</Text>
        </View>
      </View>

      {/* Section Tabs */}
      <View style={styles.sectionTabs}>
        {['overview', 'markers', 'alerts', 'zones', 'mesh'].map((section) => (
          <TouchableOpacity
            key={section}
            style={[styles.sectionTab, activeSection === section && styles.sectionTabActive]}
            onPress={() => setActiveSection(section)}
          >
            <Text style={[styles.sectionTabText, activeSection === section && styles.sectionTabTextActive]}>
              {section.charAt(0).toUpperCase() + section.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Overview Section */}
        {activeSection === 'overview' && (
          <Animated.View entering={FadeIn}>
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{markers.length}</Text>
                <Text style={styles.statLabel}>Total Markers</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>
                  {markers.filter(m => m.status === MARKER_STATUS.ACTIVE).length}
                </Text>
                <Text style={styles.statLabel}>Active Points</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{meshPeerCount}</Text>
                <Text style={styles.statLabel}>Mesh Peers</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: isOnline ? Colors.safeDark : Colors.warningDark }]}>
                <Text style={styles.statValue}>{isOnline ? '🟢' : '🟠'}</Text>
                <Text style={styles.statLabel}>{isOnline ? 'Online' : 'Mesh'}</Text>
              </View>
            </View>

            <View style={styles.quickActions}>
              <Text style={styles.sectionTitle}>Quick Actions</Text>
              
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => {
                  resetMarkerForm();
                  setShowMarkerModal(true);
                }}
              >
                <Text style={styles.actionIcon}>📍</Text>
                <Text style={styles.actionText}>Add Help Point</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, styles.actionButtonAlert]}
                onPress={() => {
                  resetAlertForm();
                  setShowAlertModal(true);
                }}
              >
                <Text style={styles.actionIcon}>🚨</Text>
                <Text style={styles.actionText}>Send Alert (RoAlert)</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}

        {/* Markers Section */}
        {activeSection === 'markers' && (
          <Animated.View entering={FadeIn}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Manage Markers</Text>
              <TouchableOpacity
                style={styles.addButton}
                onPress={() => {
                  resetMarkerForm();
                  setShowMarkerModal(true);
                }}
              >
                <Text style={styles.addButtonText}>+ Add</Text>
              </TouchableOpacity>
            </View>

            {markers.map((marker, index) => (
              <Animated.View
                key={marker.id}
                entering={SlideInRight.delay(index * 50)}
                style={styles.markerItem}
              >
                <View style={styles.markerItemLeft}>
                  <Text style={styles.markerItemIcon}>{getMarkerIcon(marker.type)}</Text>
                  <View>
                    <Text style={styles.markerItemTitle}>{marker.title}</Text>
                    <Text style={styles.markerItemType}>
                      {marker.type} • {marker.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.markerItemActions}>
                  <Switch
                    value={marker.status === MARKER_STATUS.ACTIVE}
                    onValueChange={() => handleToggleMarkerStatus(marker)}
                    trackColor={{ false: Colors.disabled, true: Colors.safe }}
                  />
                  <TouchableOpacity
                    style={styles.markerActionButton}
                    onPress={() => handleEditMarker(marker)}
                  >
                    <Text>✏️</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.markerActionButton}
                    onPress={() => handleDeleteMarker(marker)}
                  >
                    <Text>🗑️</Text>
                  </TouchableOpacity>
                </View>
              </Animated.View>
            ))}

            {markers.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No markers yet. Add your first one!</Text>
              </View>
            )}
          </Animated.View>
        )}

        {/* Alerts Section */}
        {activeSection === 'alerts' && (
          <Animated.View entering={FadeIn}>
            {/* Alerts Tabs */}
            <View style={styles.alertsTabs}>
              <TouchableOpacity
                style={[styles.alertTab, alertsTab === 'send' && styles.alertTabActive]}
                onPress={() => setAlertsTab('send')}
              >
                <Text style={[styles.alertTabText, alertsTab === 'send' && styles.alertTabTextActive]}>
                  📢 Send Alerts
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.alertTab, alertsTab === 'issues' && styles.alertTabActive]}
                onPress={() => setAlertsTab('issues')}
              >
                <Text style={[styles.alertTabText, alertsTab === 'issues' && styles.alertTabTextActive]}>
                  📝 Issues
                </Text>
                {pendingIssues.length > 0 && (
                  <View style={styles.issuesBadge}>
                    <Text style={styles.issuesBadgeText}>{pendingIssues.length}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* Send Alerts Tab */}
            {alertsTab === 'send' && (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Send Alerts</Text>
                </View>

            <TouchableOpacity
              style={styles.alertTypeCard}
              onPress={() => {
                setAlertForm({ ...alertForm, severity: ALERT_SEVERITY.CRITICAL, type: ALERT_TYPES.GENERAL });
                setShowAlertModal(true);
              }}
            >
              <View style={[styles.alertTypeIndicator, { backgroundColor: Colors.danger }]} />
              <Text style={styles.alertTypeTitle}>🚨 Critical Alert</Text>
              <Text style={styles.alertTypeDesc}>Immediate danger - highest priority</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.alertTypeCard}
              onPress={() => {
                setAlertForm({ ...alertForm, severity: ALERT_SEVERITY.HIGH, type: ALERT_TYPES.EVACUATION });
                setShowAlertModal(true);
              }}
            >
              <View style={[styles.alertTypeIndicator, { backgroundColor: Colors.warning }]} />
              <Text style={styles.alertTypeTitle}>🚪 Evacuation Order</Text>
              <Text style={styles.alertTypeDesc}>Order to evacuate an area</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.alertTypeCard}
              onPress={() => {
                setAlertForm({ ...alertForm, severity: ALERT_SEVERITY.MEDIUM, type: ALERT_TYPES.SHELTER });
                setShowAlertModal(true);
              }}
            >
              <View style={[styles.alertTypeIndicator, { backgroundColor: Colors.caution }]} />
              <Text style={styles.alertTypeTitle}>🏠 Shelter Notice</Text>
              <Text style={styles.alertTypeDesc}>Shelter in place advisory</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.alertTypeCard}
              onPress={() => {
                setAlertForm({ ...alertForm, severity: ALERT_SEVERITY.LOW, type: ALERT_TYPES.ALL_CLEAR });
                setShowAlertModal(true);
              }}
            >
              <View style={[styles.alertTypeIndicator, { backgroundColor: Colors.safe }]} />
              <Text style={styles.alertTypeTitle}>✅ All Clear</Text>
              <Text style={styles.alertTypeDesc}>Danger has passed notification</Text>
            </TouchableOpacity>
              </>
            )}

            {/* Issues Tab */}
            {alertsTab === 'issues' && (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Pending Issues</Text>
                  <TouchableOpacity
                    style={styles.refreshButton}
                    onPress={loadPendingIssues}
                  >
                    <Text style={styles.refreshButtonText}>🔄</Text>
                  </TouchableOpacity>
                </View>

                {loadingIssues ? (
                  <View style={styles.emptyState}>
                    <Text style={styles.emptyText}>Loading issues...</Text>
                  </View>
                ) : pendingIssues.length === 0 ? (
                  <View style={styles.emptyState}>
                    <Text style={styles.emptyText}>No pending issues</Text>
                  </View>
                ) : (
                  pendingIssues.map((issue, index) => (
                    <Animated.View
                      key={issue.id}
                      entering={SlideInRight.delay(index * 50)}
                      style={styles.issueCard}
                    >
                      <View style={styles.issueCardHeader}>
                        <View style={styles.issueCardLeft}>
                          <Text style={styles.issueIcon}>📍</Text>
                          <View>
                            <Text style={styles.issueTitle}>{issue.title}</Text>
                            <Text style={styles.issueMeta}>
                              Reported by {issue.user?.full_name || 'Unknown'} • {new Date(issue.created_at).toLocaleDateString()}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {issue.description && (
                        <Text style={styles.issueDescription}>{issue.description}</Text>
                      )}

                      <View style={styles.issueLocation}>
                        <Text style={styles.issueLocationText}>
                          📍 {issue.latitude.toFixed(4)}, {issue.longitude.toFixed(4)}
                        </Text>
                      </View>

                      <View style={styles.issueActions}>
                        <TouchableOpacity
                          style={[styles.issueActionButton, styles.issueRejectButton]}
                          onPress={() => handleRejectIssuePress(issue)}
                        >
                          <Text style={styles.issueRejectButtonText}>✖ Reject</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.issueActionButton, styles.issueAcceptButton]}
                          onPress={() => handleAcceptIssuePress(issue)}
                        >
                          <Text style={styles.issueAcceptButtonText}>✓ Accept</Text>
                        </TouchableOpacity>
                      </View>
                    </Animated.View>
                  ))
                )}
              </>
            )}
          </Animated.View>
        )}

        {/* Disaster Zones Section */}
        {activeSection === 'zones' && (
          <Animated.View entering={FadeIn}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Disaster Zones</Text>
              <TouchableOpacity
                style={styles.addButton}
                onPress={() => {
                  setDisasterZoneForm({
                    title: '',
                    description: '',
                    latitude: location?.latitude?.toString() || '',
                    longitude: location?.longitude?.toString() || '',
                    epicenterRadius: '500',
                    innerRadius: '1000',
                    middleRadius: '2000',
                    outerRadius: '5000',
                  });
                  setShowDisasterZoneModal(true);
                }}
              >
                <Text style={styles.addButtonText}>+ Add Zone</Text>
              </TouchableOpacity>
            </View>

            {affectedAreas.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No disaster zones created</Text>
                <Text style={styles.emptySubtext}>Create zones to show danger areas to citizens</Text>
              </View>
            ) : (
              affectedAreas.map((area, index) => (
                <Animated.View
                  key={area.id}
                  entering={SlideInRight.delay(index * 50)}
                  style={styles.zoneCard}
                >
                  <View style={styles.zoneCardHeader}>
                    <Text style={styles.zoneIcon}>⚠️</Text>
                    <View style={styles.zoneCardInfo}>
                      <Text style={styles.zoneTitle}>{area.title || 'Disaster Zone'}</Text>
                      <Text style={styles.zoneMeta}>
                        Epicenter: {area.epicenterRadius || 500}m • Outer: {area.outerRadius || 5000}m
                      </Text>
                    </View>
                  </View>
                  {area.description && (
                    <Text style={styles.zoneDescription}>{area.description}</Text>
                  )}
                  <Text style={styles.zoneLocation}>
                    📍 {area.latitude?.toFixed(4)}, {area.longitude?.toFixed(4)}
                  </Text>
                </Animated.View>
              ))
            )}
          </Animated.View>
        )}

        {/* Mesh Network Section */}
        {activeSection === 'mesh' && (
          <Animated.View entering={FadeIn}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>📡 Bluetooth Mesh Network</Text>
            </View>

            {/* Mesh Status Card */}
            <View style={styles.meshStatusCard}>
              <View style={styles.meshStatusRow}>
                <Text style={styles.meshStatusLabel}>Status:</Text>
                <View style={[styles.meshStatusBadge, isMeshActive && styles.meshStatusActive]}>
                  <Text style={styles.meshStatusText}>
                    {isMeshActive ? '🟢 Active' : '🔴 Inactive'}
                  </Text>
                </View>
              </View>
              <View style={styles.meshStatusRow}>
                <Text style={styles.meshStatusLabel}>Connected Peers:</Text>
                <Text style={styles.meshStatusValue}>{meshPeerCount}</Text>
              </View>
              <View style={styles.meshStatusRow}>
                <Text style={styles.meshStatusLabel}>Device ID:</Text>
                <Text style={styles.meshDeviceId}>{meshDeviceId?.substring(0, 12)}...</Text>
              </View>
            </View>

            {/* Connected Peers List */}
            <Text style={styles.subsectionTitle}>Connected Devices ({meshPeers.length})</Text>
            {meshPeers.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No peers connected</Text>
                <Text style={styles.emptySubtext}>Mesh network will discover nearby devices automatically</Text>
              </View>
            ) : (
              meshPeers.map((peer, index) => (
                <Animated.View
                  key={peer.id}
                  entering={SlideInRight.delay(index * 50)}
                  style={styles.meshPeerCard}
                >
                  <View style={styles.meshPeerHeader}>
                    <View style={styles.meshPeerIcon}>
                      <Text style={styles.meshPeerIconText}>
                        {peer.role === 'authority' ? '👮' : peer.role === 'emergency' ? '🚑' : '👤'}
                      </Text>
                    </View>
                    <View style={styles.meshPeerInfo}>
                      <Text style={styles.meshPeerName}>{peer.name || `Device ${index + 1}`}</Text>
                      <Text style={styles.meshPeerRole}>
                        {peer.role === 'authority' ? 'Authority' : peer.role === 'emergency' ? 'Emergency Team' : 'Civilian'}
                      </Text>
                    </View>
                    <View style={styles.meshPeerSignal}>
                      <Text style={styles.meshPeerSignalText}>📶 {peer.signalStrength || 75}%</Text>
                      <Text style={styles.meshPeerDistance}>{peer.distance || 50}m</Text>
                    </View>
                  </View>
                </Animated.View>
              ))
            )}

            {/* Mesh Actions */}
            <Text style={styles.subsectionTitle}>Mesh Actions</Text>
            <TouchableOpacity
              style={[styles.meshActionButton, styles.meshActionButtonPrimary]}
              onPress={async () => {
                const testAlert = {
                  title: 'Mesh Test Alert',
                  message: 'This is a test broadcast via Bluetooth mesh network',
                  severity: 'medium',
                  type: 'general',
                };
                const result = await broadcastMeshAlert(testAlert);
                if (result.success) {
                  Alert.alert('Success', `Alert broadcasted to ${result.peerCount || meshPeerCount} devices via mesh`);
                } else {
                  Alert.alert('Error', 'Failed to broadcast via mesh');
                }
              }}
            >
              <Text style={styles.meshActionButtonText}>📡 Broadcast Test Alert</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.meshActionButton}
              onPress={async () => {
                const result = await broadcastMeshMessage({
                  type: 'test',
                  content: 'Test message via mesh network',
                  timestamp: new Date().toISOString(),
                });
                if (result.success) {
                  Alert.alert('Success', `Message sent to ${result.peerCount || meshPeerCount} peers`);
                }
              }}
            >
              <Text style={styles.meshActionButtonText}>💬 Send Test Message</Text>
            </TouchableOpacity>

            {/* Mesh Info */}
            <View style={styles.meshInfoCard}>
              <Text style={styles.meshInfoTitle}>ℹ️ About Mesh Network</Text>
              <Text style={styles.meshInfoText}>
                • Works offline via Bluetooth/WiFi Direct{'\n'}
                • Automatically discovers nearby devices{'\n'}
                • Messages relay through multiple hops{'\n'}
                • Range: ~100 meters per hop{'\n'}
                • Perfect for disaster scenarios when internet is down
              </Text>
            </View>
          </Animated.View>
        )}
      </ScrollView>

      {/* Marker Modal */}
      <Modal
        visible={showMarkerModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMarkerModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>
              {editingMarker ? 'Edit Marker' : 'Add New Marker'}
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Title *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Medical Center"
                placeholderTextColor={Colors.textMuted}
                value={markerForm.title}
                onChangeText={(text) => setMarkerForm({ ...markerForm, title: text })}
              />

              <Text style={styles.inputLabel}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Additional details..."
                placeholderTextColor={Colors.textMuted}
                multiline
                value={markerForm.description}
                onChangeText={(text) => setMarkerForm({ ...markerForm, description: text })}
              />

              <Text style={styles.inputLabel}>Type</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.typeSelector}>
                {markerTypeOptions.map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.typeOption,
                      markerForm.type === option.value && styles.typeOptionActive,
                    ]}
                    onPress={() => setMarkerForm({ ...markerForm, type: option.value })}
                  >
                    <Text style={styles.typeOptionIcon}>{option.icon}</Text>
                    <Text style={styles.typeOptionLabel}>{option.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.inputLabel}>Location *</Text>
              <Text style={styles.mapHint}>
                Tap on the map below to select the marker location
              </Text>
              {mapRegion && (
                <View style={styles.mapContainer}>
                  <MapView
                    ref={mapModalRef}
                    style={styles.map}
                    provider={PROVIDER_GOOGLE}
                    initialRegion={mapRegion}
                    onPress={handleMapPress}
                    onRegionChangeComplete={setMapRegion}
                  >
                    {selectedLocation && (
                      <MapMarker
                        coordinate={selectedLocation}
                        anchor={{ x: 0.5, y: 0.5 }}
                      >
                        <View style={styles.mapMarkerPin}>
                          <Text style={styles.mapMarkerIcon}>
                            {getMarkerIcon(markerForm.type)}
                          </Text>
                        </View>
                      </MapMarker>
                    )}
                  </MapView>
                  {selectedLocation && (
                    <View style={styles.coordinatesDisplay}>
                      <Text style={styles.coordinatesText}>
                        {selectedLocation.latitude.toFixed(6)}, {selectedLocation.longitude.toFixed(6)}
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => {
                  setShowMarkerModal(false);
                  resetMarkerForm();
                }}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSubmitButton}
                onPress={handleMarkerSubmit}
              >
                <Text style={styles.modalSubmitText}>
                  {editingMarker ? 'Update' : 'Add Marker'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Alert Modal */}
      <Modal
        visible={showAlertModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAlertModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>📢 Send Alert</Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Title *</Text>
              <TextInput
                style={styles.input}
                placeholder="Alert title"
                placeholderTextColor={Colors.textMuted}
                value={alertForm.title}
                onChangeText={(text) => setAlertForm({ ...alertForm, title: text })}
              />

              <Text style={styles.inputLabel}>Message *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Alert message..."
                placeholderTextColor={Colors.textMuted}
                multiline
                value={alertForm.message}
                onChangeText={(text) => setAlertForm({ ...alertForm, message: text })}
              />

              <Text style={styles.inputLabel}>Severity</Text>
              <View style={styles.severitySelector}>
                {severityOptions.map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.severityOption,
                      { borderColor: option.color },
                      alertForm.severity === option.value && { backgroundColor: option.color },
                    ]}
                    onPress={() => setAlertForm({ ...alertForm, severity: option.value })}
                  >
                    <Text
                      style={[
                        styles.severityOptionText,
                        alertForm.severity === option.value && styles.severityOptionTextActive,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Location (optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Downtown area"
                placeholderTextColor={Colors.textMuted}
                value={alertForm.location}
                onChangeText={(text) => setAlertForm({ ...alertForm, location: text })}
              />

              <Text style={styles.inputLabel}>Instructions (optional)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="What should people do?"
                placeholderTextColor={Colors.textMuted}
                multiline
                value={alertForm.instructions}
                onChangeText={(text) => setAlertForm({ ...alertForm, instructions: text })}
              />

              <View style={styles.meshBroadcastOption}>
                <Text style={styles.meshBroadcastText}>
                  📡 Broadcast via Mesh ({meshPeerCount} peers)
                </Text>
                <Switch
                  value={alertForm.broadcastToMesh}
                  onValueChange={(value) => setAlertForm({ ...alertForm, broadcastToMesh: value })}
                  trackColor={{ false: Colors.disabled, true: Colors.warning }}
                />
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => {
                  setShowAlertModal(false);
                  resetAlertForm();
                }}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmitButton, styles.modalSubmitButtonAlert]}
                onPress={handleAlertSubmit}
              >
                <Text style={styles.modalSubmitText}>🚨 Send Alert</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Disaster Zone Modal */}
      <Modal
        visible={showDisasterZoneModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDisasterZoneModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>⚠️ Create Disaster Zone</Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Title *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Earthquake Epicenter"
                placeholderTextColor={Colors.textMuted}
                value={disasterZoneForm.title}
                onChangeText={(text) => setDisasterZoneForm({ ...disasterZoneForm, title: text })}
              />

              <Text style={styles.inputLabel}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Additional details..."
                placeholderTextColor={Colors.textMuted}
                multiline
                value={disasterZoneForm.description}
                onChangeText={(text) => setDisasterZoneForm({ ...disasterZoneForm, description: text })}
              />

              <Text style={styles.inputLabel}>Latitude *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., 46.7832"
                placeholderTextColor={Colors.textMuted}
                keyboardType="numeric"
                value={disasterZoneForm.latitude}
                onChangeText={(text) => setDisasterZoneForm({ ...disasterZoneForm, latitude: text })}
              />

              <Text style={styles.inputLabel}>Longitude *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., 23.6089"
                placeholderTextColor={Colors.textMuted}
                keyboardType="numeric"
                value={disasterZoneForm.longitude}
                onChangeText={(text) => setDisasterZoneForm({ ...disasterZoneForm, longitude: text })}
              />

              <Text style={styles.inputLabel}>Epicenter Radius (meters) - Red Zone</Text>
              <TextInput
                style={styles.input}
                placeholder="500"
                placeholderTextColor={Colors.textMuted}
                keyboardType="numeric"
                value={disasterZoneForm.epicenterRadius}
                onChangeText={(text) => setDisasterZoneForm({ ...disasterZoneForm, epicenterRadius: text })}
              />

              <Text style={styles.inputLabel}>Inner Radius (meters) - Light Red Zone</Text>
              <TextInput
                style={styles.input}
                placeholder="1000"
                placeholderTextColor={Colors.textMuted}
                keyboardType="numeric"
                value={disasterZoneForm.innerRadius}
                onChangeText={(text) => setDisasterZoneForm({ ...disasterZoneForm, innerRadius: text })}
              />

              <Text style={styles.inputLabel}>Middle Radius (meters) - Orange Zone</Text>
              <TextInput
                style={styles.input}
                placeholder="2000"
                placeholderTextColor={Colors.textMuted}
                keyboardType="numeric"
                value={disasterZoneForm.middleRadius}
                onChangeText={(text) => setDisasterZoneForm({ ...disasterZoneForm, middleRadius: text })}
              />

              <Text style={styles.inputLabel}>Outer Radius (meters) - Yellow Zone</Text>
              <TextInput
                style={styles.input}
                placeholder="5000"
                placeholderTextColor={Colors.textMuted}
                keyboardType="numeric"
                value={disasterZoneForm.outerRadius}
                onChangeText={(text) => setDisasterZoneForm({ ...disasterZoneForm, outerRadius: text })}
              />

              <TouchableOpacity
                style={styles.useLocationButton}
                onPress={() => {
                  if (location) {
                    setDisasterZoneForm({
                      ...disasterZoneForm,
                      latitude: location.latitude.toString(),
                      longitude: location.longitude.toString(),
                    });
                  }
                }}
              >
                <Text style={styles.useLocationButtonText}>📍 Use Current Location</Text>
              </TouchableOpacity>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setShowDisasterZoneModal(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmitButton, { backgroundColor: Colors.danger }]}
                onPress={handleDisasterZoneSubmit}
              >
                <Text style={styles.modalSubmitText}>⚠️ Create Zone</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  unauthorized: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  unauthorizedIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  unauthorizedTitle: {
    color: Colors.textPrimary,
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  unauthorizedText: {
    color: Colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 24,
  },
  unauthorizedButton: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
  },
  unauthorizedButtonText: {
    color: Colors.textDark,
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    color: Colors.textPrimary,
    fontSize: 22,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    color: Colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  headerStats: {
    alignItems: 'flex-end',
  },
  statText: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  logoutButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.danger,
  },
  logoutText: {
    color: Colors.danger,
    fontSize: 14,
  },
  sectionTabs: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  sectionTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: Colors.backgroundCard,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sectionTabActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  sectionTabText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  sectionTabTextActive: {
    color: Colors.textDark,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: Colors.backgroundCard,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statValue: {
    color: Colors.textPrimary,
    fontSize: 28,
    fontWeight: 'bold',
  },
  statLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },
  quickActions: {
    gap: 12,
  },
  sectionTitle: {
    color: Colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.backgroundCard,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actionButtonAlert: {
    borderColor: Colors.danger,
    backgroundColor: 'rgba(255, 0, 0, 0.1)',
  },
  actionIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  actionText: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  addButton: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addButtonText: {
    color: Colors.textDark,
    fontSize: 14,
    fontWeight: '600',
  },
  markerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.backgroundCard,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  markerItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  markerItemIcon: {
    fontSize: 28,
    marginRight: 12,
  },
  markerItemTitle: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },
  markerItemType: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  markerItemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  markerActionButton: {
    padding: 6,
  },
  emptyState: {
    padding: 32,
    alignItems: 'center',
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: 15,
  },
  alertTypeCard: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
  },
  alertTypeIndicator: {
    width: 4,
    height: 40,
    borderRadius: 2,
    marginRight: 14,
  },
  alertTypeTitle: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  alertTypeDesc: {
    color: Colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.backgroundOverlay,
    justifyContent: 'flex-end',
  },
  modal: {
    backgroundColor: Colors.backgroundCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '85%',
  },
  modalTitle: {
    color: Colors.textPrimary,
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  inputLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
    marginBottom: 6,
    marginTop: 12,
  },
  input: {
    backgroundColor: Colors.backgroundLight,
    borderRadius: 10,
    padding: 14,
    color: Colors.textPrimary,
    fontSize: 15,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  typeSelector: {
    marginVertical: 8,
  },
  typeOption: {
    alignItems: 'center',
    padding: 12,
    marginRight: 10,
    borderRadius: 10,
    backgroundColor: Colors.backgroundLight,
    borderWidth: 1,
    borderColor: Colors.border,
    minWidth: 80,
  },
  typeOptionActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  typeOptionIcon: {
    fontSize: 24,
    marginBottom: 4,
  },
  typeOptionLabel: {
    color: Colors.textPrimary,
    fontSize: 11,
  },
  coordinateRow: {
    flexDirection: 'row',
    gap: 12,
  },
  coordinateField: {
    flex: 1,
  },
  severitySelector: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  severityOption: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 2,
    backgroundColor: 'transparent',
  },
  severityOptionText: {
    color: Colors.textPrimary,
    fontSize: 12,
    fontWeight: '500',
  },
  severityOptionTextActive: {
    color: Colors.textDark,
  },
  meshBroadcastOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    padding: 12,
    backgroundColor: Colors.backgroundLight,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.warning,
  },
  meshBroadcastText: {
    color: Colors.textPrimary,
    fontSize: 14,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  modalCancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalCancelText: {
    color: Colors.textSecondary,
    fontSize: 16,
  },
  modalSubmitButton: {
    flex: 1,
    backgroundColor: Colors.accent,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalSubmitButtonAlert: {
    backgroundColor: Colors.danger,
  },
  modalSubmitText: {
    color: Colors.textDark,
    fontSize: 16,
    fontWeight: '600',
  },
  alertsTabs: {
    flexDirection: 'row',
    marginBottom: 16,
    gap: 8,
  },
  alertTab: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: Colors.backgroundCard,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  alertTabActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  alertTabText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  alertTabTextActive: {
    color: Colors.textDark,
    fontWeight: '600',
  },
  issuesBadge: {
    backgroundColor: Colors.danger,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  issuesBadgeText: {
    color: Colors.textDark,
    fontSize: 11,
    fontWeight: 'bold',
  },
  refreshButton: {
    padding: 8,
  },
  refreshButtonText: {
    fontSize: 18,
  },
  issueCard: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  issueCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  issueCardLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  issueIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  issueTitle: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  issueMeta: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  issueDescription: {
    color: Colors.textSecondary,
    fontSize: 14,
    marginTop: 8,
    marginBottom: 8,
    lineHeight: 20,
  },
  issueLocation: {
    marginTop: 8,
    marginBottom: 12,
  },
  issueLocationText: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  issueActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  issueActionButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  issueAcceptButton: {
    backgroundColor: Colors.safe,
  },
  issueRejectButton: {
    backgroundColor: Colors.backgroundLight,
    borderWidth: 1,
    borderColor: Colors.danger,
  },
  issueAcceptButtonText: {
    color: Colors.textDark,
    fontSize: 15,
    fontWeight: '600',
  },
  issueRejectButtonText: {
    color: Colors.danger,
    fontSize: 15,
    fontWeight: '600',
  },
  mapHint: {
    color: Colors.textMuted,
    fontSize: 12,
    marginBottom: 8,
    fontStyle: 'italic',
  },
  useLocationButton: {
    marginTop: 12,
    padding: 12,
    backgroundColor: Colors.accent,
    borderRadius: 10,
    alignItems: 'center',
  },
  useLocationButtonText: {
    color: Colors.textDark,
    fontSize: 14,
    fontWeight: '600',
  },
  zoneCard: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  zoneCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  zoneIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  zoneCardInfo: {
    flex: 1,
  },
  zoneTitle: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  zoneMeta: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  zoneDescription: {
    color: Colors.textSecondary,
    fontSize: 14,
    marginTop: 8,
    marginBottom: 8,
  },
  zoneLocation: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 4,
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    color: Colors.textMuted,
    fontSize: 14,
    textAlign: 'center',
  },
  mapContainer: {
    height: 250,
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 8,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  map: {
    width: '100%',
    height: '100%',
  },
  mapMarkerPin: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  mapMarkerIcon: {
    fontSize: 18,
    textAlign: 'center',
  },
  coordinatesDisplay: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: 'center',
  },
  coordinatesText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '500',
  },
  subsectionTitle: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    marginTop: 20,
    marginBottom: 12,
  },
  meshStatusCard: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  meshStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  meshStatusLabel: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
  meshStatusValue: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  meshStatusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: Colors.backgroundLight,
  },
  meshStatusActive: {
    backgroundColor: Colors.safe,
  },
  meshStatusText: {
    color: Colors.textDark,
    fontSize: 12,
    fontWeight: '600',
  },
  meshDeviceId: {
    color: Colors.textMuted,
    fontSize: 12,
    fontFamily: 'monospace',
  },
  meshPeerCard: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  meshPeerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  meshPeerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.backgroundLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  meshPeerIconText: {
    fontSize: 24,
  },
  meshPeerInfo: {
    flex: 1,
  },
  meshPeerName: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  meshPeerRole: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  meshPeerSignal: {
    alignItems: 'flex-end',
  },
  meshPeerSignalText: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
  },
  meshPeerDistance: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  meshActionButton: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  meshActionButtonPrimary: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  meshActionButtonText: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  meshInfoCard: {
    backgroundColor: Colors.backgroundLight,
    borderRadius: 12,
    padding: 16,
    marginTop: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  meshInfoTitle: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  meshInfoText: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
  },
});

export default AdminScreen;

