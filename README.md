<<<<<<< HEAD
# 🌐 SAFENODE 5

> **Crisis Response System for Emergencies**

A React Native/Expo application for B2G (Business-to-Government) emergency response, enabling authorities to transmit vital data to citizens during crisis situations.

![Platform](https://img.shields.io/badge/platform-iOS%20%7C%20Android-blue)
![Expo](https://img.shields.io/badge/Expo-SDK%2050-000020)
![License](https://img.shields.io/badge/license-MIT-green)

---

## ✨ Features

### 🗺️ Interactive Maps
- Real-time map with colored markers (medical, shelter, hazard, etc.)
- Affected area visualization with concentric circles
- User location tracking with offline caching
- Problem reporting on map

### 📡 Offline Mesh Networking
- P2P communication via Bluetooth/WiFi Direct
- Message propagation through device chain (10-100m per hop)
- Automatic switch between online and mesh mode
- Alert broadcasting through mesh network

### 🚨 Emergency Alerts (RoAlert-style)
- Push notifications with severity levels
- Broadcast from authorities to all users
- Geofence-based location alerts
- Support for images and instructions

### 💬 Secure Chat
- Private messaging with authorities
- Works online (Supabase) and offline (mesh)
- Message queuing when offline

### 👮 Authority Dashboard
- Add/edit/remove map markers
- Send emergency alerts
- Toggle help point status
- Broadcast via mesh network

---

## 🚀 Quick Start

```bash
# Clone and install
git clone <repository>
cd SwarmNode
npm install

# Start development server
npx expo start

# Scan QR code with Expo Go app
```

---

## 📱 Screenshots

| Live Map | Offline Mode | Alerts | Admin Dashboard |
|----------|--------------|--------|-----------------|
| Real-time markers | Mesh networking | Emergency alerts | Authority controls |

---

## 🛠️ Tech Stack

- **Frontend:** React Native, Expo SDK 50
- **UI:** React Native Reanimated, Custom Components
- **Maps:** react-native-maps (Google Maps)
- **Backend:** Supabase (Auth, Database, Realtime, Storage)
- **Offline:** AsyncStorage, Expo FileSystem
- **Networking:** Bridgefy SDK (mesh), NetInfo

---

## 📋 Requirements

- Node.js 18+
- Expo CLI
- Expo Go app (for testing)
- Supabase account (for backend)
- Google Maps API key

---

## ⚙️ Configuration

1. **Supabase:** Set your credentials in `src/utils/constants.js`
2. **Google Maps:** Add API keys in `app.json`
3. **Bridgefy:** Add API key for mesh networking

See [SETUP_GUIDE.md](./SETUP_GUIDE.md) for detailed instructions.

---

## 🎮 Demo Mode

Try the app without backend setup:

1. Launch the app
2. Go to Login
3. Choose **Demo Mode** (Citizen/Authority/Admin)

---

## 📁 Project Structure

```
SwarmNode/
├── App.js              # Entry point
├── src/
│   ├── components/     # UI components
│   ├── screens/        # App screens
│   ├── context/        # State management
│   ├── services/       # Business logic
│   ├── hooks/          # Custom hooks
│   ├── navigation/     # Navigation
│   └── utils/          # Utilities
└── assets/             # Images, icons
```

---

## 🏗️ Building

```bash
# Install EAS CLI
npm install -g eas-cli

# Build for production
eas build --platform all
```

---

## 📖 Documentation

- [Setup Guide](./SETUP_GUIDE.md) - Complete setup instructions
- [Expo Docs](https://docs.expo.dev) - Expo documentation
- [Supabase Docs](https://supabase.com/docs) - Backend documentation

---

## 🎨 Color Scheme

| Color | Hex | Usage |
|-------|-----|-------|
| Deep Blue | `#003366` | Background |
| Red | `#FF0000` | Alerts, Hazards |
| Green | `#00FF00` | Medical, Safe |
| Orange | `#FFA500` | Warnings |
| Yellow | `#FFFF00` | Outer zones |
| Cyan | `#00BFFF` | Accents |

---

## 🤝 Contributing

Contributions welcome! Please read the setup guide and follow the existing code style.

---

## 📄 License

MIT License - See LICENSE file for details.

---

**Built with ❤️ for crisis response and community safety**
