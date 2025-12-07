# SWARMNODE Start Script
# Run this to start the app with LAN mode (no tunnel needed)

Write-Host "Starting SWARMNODE in LAN mode..." -ForegroundColor Cyan

# Get local IP address
$localIP = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { 
    $_.InterfaceAlias -notmatch "Loopback" -and 
    $_.IPAddress -notmatch "^169" -and
    $_.IPAddress -notmatch "^127"
} | Select-Object -First 1).IPAddress

if ($localIP) {
    Write-Host "Your local IP: $localIP" -ForegroundColor Green
    Write-Host "Make sure your phone is on the SAME WiFi network!" -ForegroundColor Yellow
} else {
    Write-Host "Could not detect local IP. Using default LAN mode." -ForegroundColor Yellow
}

# Start Expo in LAN mode
npx expo start --lan --clear

