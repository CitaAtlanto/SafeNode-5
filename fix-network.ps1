# Permanent Network Fix for SWARMNODE
# Run this ONCE as Administrator to fix all network issues

Write-Host "Setting up permanent network fix..." -ForegroundColor Cyan

# 1. Add persistent firewall rules
Write-Host "Adding firewall rules..." -ForegroundColor Yellow
netsh advfirewall firewall delete rule name="Node.js Expo" 2>$null
netsh advfirewall firewall add rule name="Node.js Expo" dir=in action=allow program="C:\Program Files\nodejs\node.exe" enable=yes profile=any

netsh advfirewall firewall delete rule name="Expo 8081" 2>$null
netsh advfirewall firewall add rule name="Expo 8081" dir=in action=allow protocol=TCP localport=8081 enable=yes profile=any

netsh advfirewall firewall delete rule name="Expo 19000" 2>$null
netsh advfirewall firewall add rule name="Expo 19000" dir=in action=allow protocol=TCP localport=19000 enable=yes profile=any

netsh advfirewall firewall delete rule name="Expo 19001" 2>$null
netsh advfirewall firewall add rule name="Expo 19001" dir=in action=allow protocol=TCP localport=19001 enable=yes profile=any

Write-Host "Firewall rules added!" -ForegroundColor Green

# 2. Check if ports are available
Write-Host "`nChecking ports..." -ForegroundColor Yellow
$port8081 = Get-NetTCPConnection -LocalPort 8081 -ErrorAction SilentlyContinue
$port19000 = Get-NetTCPConnection -LocalPort 19000 -ErrorAction SilentlyContinue

if ($port8081) {
    Write-Host "WARNING: Port 8081 is in use. You may need to close other apps." -ForegroundColor Red
}
if ($port19000) {
    Write-Host "WARNING: Port 19000 is in use. You may need to close other apps." -ForegroundColor Red
}

# 3. Show network info
Write-Host "`nYour network info:" -ForegroundColor Yellow
$ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { 
    $_.InterfaceAlias -notmatch "Loopback" -and 
    $_.IPAddress -notmatch "^169" -and
    $_.IPAddress -notmatch "^127"
} | Select-Object -First 1).IPAddress

if ($ip) {
    Write-Host "Local IP: $ip" -ForegroundColor Green
    Write-Host "Make sure your phone is on the SAME WiFi network!" -ForegroundColor Yellow
} else {
    Write-Host "Could not detect IP. Check your network connection." -ForegroundColor Red
}

Write-Host "`nSetup complete! You can now use 'npx expo start' normally." -ForegroundColor Green

