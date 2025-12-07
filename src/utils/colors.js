/**
 * SWARMNODE Color Palette
 * Crisis Response System Colors
 */

export const Colors = {
  // Primary Colors
  primary: '#003366',        // Deep Blue - Main background
  primaryDark: '#001a33',    // Darker blue for gradients
  primaryLight: '#004d99',   // Lighter blue for highlights
  
  // Alert Colors
  danger: '#FF0000',         // Red - Alerts, epicenters, hazards
  dangerDark: '#CC0000',     // Darker red
  dangerLight: '#FF3333',    // Lighter red
  dangerTransparent: 'rgba(255, 0, 0, 0.3)', // For circles
  
  // Warning Colors
  warning: '#FFA500',        // Orange - Warnings
  warningDark: '#CC8400',    // Darker orange
  warningLight: '#FFB733',   // Lighter orange
  warningTransparent: 'rgba(255, 165, 0, 0.25)', // For circles
  
  // Outer Zone Colors
  caution: '#FFFF00',        // Yellow - Outer zones
  cautionDark: '#CCCC00',    // Darker yellow
  cautionLight: '#FFFF33',   // Lighter yellow
  cautionTransparent: 'rgba(255, 255, 0, 0.2)', // For circles
  
  // Safe/Medical Colors
  safe: '#00FF00',           // Green - Medical points, safe zones
  safeDark: '#00CC00',       // Darker green
  safeLight: '#33FF33',      // Lighter green
  safeTransparent: 'rgba(0, 255, 0, 0.25)', // For circles
  
  // Shelter Colors
  shelter: '#4169E1',        // Royal Blue - Shelters
  shelterDark: '#3457C6',    // Darker shelter blue
  shelterTransparent: 'rgba(65, 105, 225, 0.3)',
  
  // Status Colors
  online: '#00FF00',         // Online status
  offline: '#FF6600',        // Offline/mesh mode
  disabled: '#666666',       // Disabled items
  
  // Text Colors
  textPrimary: '#FFFFFF',    // White text
  textSecondary: '#B0B0B0',  // Gray text
  textDark: '#000000',       // Black text
  textMuted: '#808080',      // Muted text
  
  // Background Colors
  background: '#003366',     // Main background
  backgroundDark: '#001a33', // Darker background
  backgroundLight: '#004080', // Lighter background
  backgroundCard: '#002244', // Card background
  backgroundOverlay: 'rgba(0, 0, 0, 0.7)', // Modal overlay
  
  // Border Colors
  border: '#004d99',         // Default border
  borderLight: '#0066cc',    // Light border
  borderDark: '#001a33',     // Dark border
  
  // Accent Colors
  accent: '#00BFFF',         // Deep Sky Blue - Accents
  accentAlt: '#FF1493',      // Deep Pink - Alternative accent
  
  // Map Specific
  mapMarkerMedical: '#00FF00',
  mapMarkerShelter: '#4169E1',
  mapMarkerHazard: '#FF0000',
  mapMarkerWarning: '#FFA500',
  mapMarkerUser: '#00BFFF',
  mapMarkerAuthority: '#FFD700',
  
  // Circle Zones (affected areas)
  zoneEpicenter: 'rgba(255, 0, 0, 0.4)',
  zoneInner: 'rgba(255, 165, 0, 0.3)',
  zoneMiddle: 'rgba(255, 255, 0, 0.25)',
  zoneOuter: 'rgba(255, 255, 0, 0.15)',
};

// Gradient definitions
export const Gradients = {
  primary: ['#003366', '#001a33'],
  danger: ['#FF0000', '#CC0000'],
  warning: ['#FFA500', '#CC8400'],
  safe: ['#00FF00', '#00CC00'],
  dark: ['#002244', '#001122'],
};

// Alert severity colors
export const AlertColors = {
  critical: Colors.danger,
  high: Colors.warning,
  medium: Colors.caution,
  low: Colors.safe,
  info: Colors.accent,
};

export default Colors;

