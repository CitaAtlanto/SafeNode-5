# SWARMNODE Firewall Setup Script
# Run this ONCE as Administrator to allow Expo connections

Write-Host "Setting up Windows Firewall rules for SWARMNODE..." -ForegroundColor Cyan

# Allow Node.js through firewall
New-NetFirewallRule -DisplayName "Node.js (Expo)" -Direction Inbound -Program "C:\Program Files\nodejs\node.exe" -Action Allow -Profile Any -ErrorAction SilentlyContinue

# Allow Expo Metro ports
New-NetFirewallRule -DisplayName "Expo Metro 8081" -Direction Inbound -LocalPort 8081 -Protocol TCP -Action Allow -Profile Any -ErrorAction SilentlyContinue
New-NetFirewallRule -DisplayName "Expo Metro 19000" -Direction Inbound -LocalPort 19000 -Protocol TCP -Action Allow -Profile Any -ErrorAction SilentlyContinue
New-NetFirewallRule -DisplayName "Expo Metro 19001" -Direction Inbound -LocalPort 19001 -Protocol TCP -Action Allow -Profile Any -ErrorAction SilentlyContinue

Write-Host "Firewall rules added successfully!" -ForegroundColor Green
Write-Host "You can now use 'npm run start:lan' for faster local development" -ForegroundColor Yellow

