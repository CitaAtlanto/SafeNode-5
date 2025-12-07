# Script pentru verificarea si rezolvarea problemelor de conectare Expo
# Ruleaza: .\check-connection.ps1

Write-Host "=== Verificare Conectivitate Expo ===" -ForegroundColor Cyan
Write-Host ""

# 1. Verifica Node.js
Write-Host "1. Verificare Node.js..." -ForegroundColor Yellow
try {
    $nodeVersion = node --version
    Write-Host "   [OK] Node.js instalat: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "   [EROARE] Node.js nu este instalat!" -ForegroundColor Red
    exit 1
}

# 2. Verifica npm
Write-Host "2. Verificare npm..." -ForegroundColor Yellow
try {
    $npmVersion = npm --version
    Write-Host "   [OK] npm instalat: $npmVersion" -ForegroundColor Green
} catch {
    Write-Host "   [EROARE] npm nu este instalat!" -ForegroundColor Red
    exit 1
}

# 3. Verifica IP-ul
Write-Host "3. Verificare IP-ul laptopului..." -ForegroundColor Yellow
$ipConfig = ipconfig
$ipv4Addresses = $ipConfig | Select-String -Pattern "IPv4 Address" | ForEach-Object { $_.ToString().Split(':')[1].Trim() }
if ($ipv4Addresses) {
    Write-Host "   [OK] IP-uri gasite:" -ForegroundColor Green
    foreach ($ip in $ipv4Addresses) {
        Write-Host "     - $ip" -ForegroundColor Cyan
    }
} else {
    Write-Host "   [ATENTIE] Nu s-au gasit IP-uri IPv4" -ForegroundColor Yellow
}

# 4. Verifica porturile Expo
Write-Host "4. Verificare porturi Expo (19000, 19001, 8081)..." -ForegroundColor Yellow
$ports = @(19000, 19001, 8081)
$portsInUse = @()
foreach ($port in $ports) {
    $connection = netstat -an | Select-String ":$port"
    if ($connection) {
        $portsInUse += $port
        Write-Host "   [ATENTIE] Port $port este in uz" -ForegroundColor Yellow
    } else {
        Write-Host "   [OK] Port $port este liber" -ForegroundColor Green
    }
}

# 5. Verifica firewall-ul
Write-Host "5. Verificare firewall..." -ForegroundColor Yellow
try {
    $firewallStatus = Get-NetFirewallProfile | Select-Object Name, Enabled
    foreach ($profile in $firewallStatus) {
        if ($profile.Enabled) {
            Write-Host "   [ATENTIE] Firewall $($profile.Name) este activ" -ForegroundColor Yellow
            Write-Host "     -> Asigura-te ca Node.js este permis prin firewall" -ForegroundColor Gray
        } else {
            Write-Host "   [OK] Firewall $($profile.Name) este dezactivat" -ForegroundColor Green
        }
    }
} catch {
    Write-Host "   [ATENTIE] Nu s-a putut verifica firewall-ul" -ForegroundColor Yellow
}

# 6. Verifica daca Expo este instalat
Write-Host "6. Verificare Expo CLI..." -ForegroundColor Yellow
try {
    $expoVersion = npx expo --version 2>&1
    if ($expoVersion -match "error" -or $expoVersion -match "not found") {
        Write-Host "   [ATENTIE] Expo CLI nu este instalat global" -ForegroundColor Yellow
        Write-Host "     -> Va fi folosit din node_modules" -ForegroundColor Gray
    } else {
        Write-Host "   [OK] Expo CLI: $expoVersion" -ForegroundColor Green
    }
} catch {
    Write-Host "   [ATENTIE] Expo CLI nu este disponibil" -ForegroundColor Yellow
}

# 7. Verifica dependentele
Write-Host "7. Verificare dependente..." -ForegroundColor Yellow
if (Test-Path "node_modules") {
    Write-Host "   [OK] node_modules exista" -ForegroundColor Green
    $packageCount = (Get-ChildItem -Path "node_modules" -Directory).Count
    Write-Host "     -> $packageCount pachete instalate" -ForegroundColor Gray
} else {
    Write-Host "   [EROARE] node_modules nu exista!" -ForegroundColor Red
    Write-Host "     -> Ruleaza: npm install" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "=== Recomandari ===" -ForegroundColor Cyan
Write-Host ""

# Recomandari bazate pe verificari
if ($portsInUse.Count -gt 0) {
    Write-Host "[ATENTIE] Porturi in uz detectate. Incearca:" -ForegroundColor Yellow
    Write-Host "  npm run start:tunnel" -ForegroundColor Cyan
    Write-Host ""
}

Write-Host "Pentru conectare cu telefonul:" -ForegroundColor Yellow
Write-Host "  1. Asigura-te ca telefonul si laptopul sunt pe ACEEASI retea WiFi" -ForegroundColor White
Write-Host "  2. Ruleaza: npm run start:tunnel (cel mai sigur)" -ForegroundColor Cyan
Write-Host "  3. Sau: npm run start:lan (daca sunt pe acelasi WiFi)" -ForegroundColor Cyan
Write-Host "  4. Scaneaza QR-ul cu Expo Go pe telefon" -ForegroundColor White
Write-Host ""

Write-Host "Pentru mai multe informatii, vezi: CONNECTION_GUIDE.md" -ForegroundColor Gray
Write-Host ""
