# SWARMNODE USB Connection Script
# Use this when phone and computer are NOT on same WiFi

Write-Host "Starting SWARMNODE with USB/localhost mode..." -ForegroundColor Cyan
Write-Host ""
Write-Host "For Android:" -ForegroundColor Yellow
Write-Host "1. Enable USB Debugging on your phone" -ForegroundColor White
Write-Host "2. Connect phone via USB" -ForegroundColor White
Write-Host "3. Run: adb reverse tcp:8081 tcp:8081" -ForegroundColor White
Write-Host "4. Then scan QR code or use: npx expo start --android" -ForegroundColor White
Write-Host ""
Write-Host "For iOS (Mac only):" -ForegroundColor Yellow
Write-Host "1. Connect iPhone via USB" -ForegroundColor White
Write-Host "2. Run: npx expo start --ios" -ForegroundColor White
Write-Host ""

# Start with localhost (works with USB port forwarding)
npx expo start --localhost --clear

