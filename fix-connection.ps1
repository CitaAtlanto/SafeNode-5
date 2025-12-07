# Script pentru rezolvarea erorii "Failed to download remote update"
# Ruleaza: .\fix-connection.ps1

Write-Host "=== Rezolvare Eroare: Failed to download remote update ===" -ForegroundColor Cyan
Write-Host ""

# 1. Opreste procesele Expo existente
Write-Host "1. Oprire procese Expo existente..." -ForegroundColor Yellow
$expoProcesses = Get-Process -Name "node" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like "*expo*" -or $_.Path -like "*node*" }
if ($expoProcesses) {
    Write-Host "   [INFO] Procese Node.js gasite, se vor opri la pornirea Expo" -ForegroundColor Gray
} else {
    Write-Host "   [OK] Nu exista procese Expo active" -ForegroundColor Green
}

# 2. Curata cache-ul
Write-Host "2. Curatare cache Expo..." -ForegroundColor Yellow
if (Test-Path ".expo") {
    Remove-Item -Recurse -Force ".expo" -ErrorAction SilentlyContinue
    Write-Host "   [OK] Cache .expo sters" -ForegroundColor Green
}
if (Test-Path "node_modules/.cache") {
    Remove-Item -Recurse -Force "node_modules/.cache" -ErrorAction SilentlyContinue
    Write-Host "   [OK] Cache node_modules sters" -ForegroundColor Green
}

# 3. Verifica si repara firewall-ul
Write-Host "3. Verificare si reparare firewall..." -ForegroundColor Yellow
try {
    # Verifica daca regula exista
    $existingRule = Get-NetFirewallRule -DisplayName "Expo Metro Bundler" -ErrorAction SilentlyContinue
    if (-not $existingRule) {
        New-NetFirewallRule -DisplayName "Expo Metro Bundler" -Direction Inbound -Protocol TCP -LocalPort 19000,19001,8081,8097 -Action Allow -Profile Domain,Private,Public -ErrorAction SilentlyContinue | Out-Null
        Write-Host "   [OK] Reguli firewall adaugate" -ForegroundColor Green
    } else {
        Write-Host "   [OK] Reguli firewall deja existente" -ForegroundColor Green
    }
} catch {
    Write-Host "   [ATENTIE] Nu s-au putut adauga reguli firewall (necesita admin)" -ForegroundColor Yellow
}

# 4. Verifica IP-ul
Write-Host "4. Verificare IP-ul laptopului..." -ForegroundColor Yellow
$ipConfig = ipconfig
$ipv4Addresses = $ipConfig | Select-String -Pattern "IPv4 Address" | ForEach-Object { $_.ToString().Split(':')[1].Trim() }
if ($ipv4Addresses) {
    $mainIP = $ipv4Addresses[0]
    Write-Host "   [OK] IP principal: $mainIP" -ForegroundColor Green
    Write-Host "   [INFO] Foloseste acest IP pentru conexiune manuala in Expo Go" -ForegroundColor Gray
} else {
    Write-Host "   [EROARE] Nu s-a gasit IP!" -ForegroundColor Red
}

# 5. Verifica porturile
Write-Host "5. Verificare porturi..." -ForegroundColor Yellow
$ports = @(19000, 19001, 8081, 8097)
$freePorts = @()
foreach ($port in $ports) {
    $connection = netstat -an | Select-String ":$port"
    if (-not $connection) {
        $freePorts += $port
        Write-Host "   [OK] Port $port este liber" -ForegroundColor Green
    } else {
        Write-Host "   [ATENTIE] Port $port este in uz" -ForegroundColor Yellow
    }
}

Write-Host ""
Write-Host "=== Solutii Recomandate ===" -ForegroundColor Cyan
Write-Host ""

Write-Host "SOLUTIA 1: Foloseste modul TUNNEL (cel mai sigur)" -ForegroundColor Yellow
Write-Host "  npm run start:tunnel" -ForegroundColor Cyan
Write-Host "  -> Functioneaza chiar daca telefonul si laptopul sunt pe retele diferite" -ForegroundColor Gray
Write-Host "  -> Va cere autentificare Expo (cont gratuit)" -ForegroundColor Gray
Write-Host ""

Write-Host "SOLUTIA 2: Foloseste modul LAN (daca sunt pe acelasi WiFi)" -ForegroundColor Yellow
Write-Host "  npm run start:lan" -ForegroundColor Cyan
Write-Host "  -> Mai rapid decat tunnel" -ForegroundColor Gray
Write-Host "  -> Telefonul si laptopul trebuie sa fie pe ACEEASI retea WiFi" -ForegroundColor Gray
Write-Host ""

Write-Host "SOLUTIA 3: Reseteaza complet cache-ul" -ForegroundColor Yellow
Write-Host "  npm run reset" -ForegroundColor Cyan
Write-Host "  -> Curata tot cache-ul si reporneste Expo" -ForegroundColor Gray
Write-Host ""

Write-Host "SOLUTIA 4: Conectare manuala in Expo Go" -ForegroundColor Yellow
if ($mainIP) {
    Write-Host "  1. Porneste Expo: npm run start:lan" -ForegroundColor White
    Write-Host "  2. In Expo Go pe telefon:" -ForegroundColor White
    Write-Host "     - Apasa 'Enter URL manually'" -ForegroundColor White
    Write-Host "     - Introdu: exp://$mainIP`:8081" -ForegroundColor Cyan
    Write-Host ""
}

Write-Host "SOLUTIA 5: Verifica conexiunea WiFi" -ForegroundColor Yellow
Write-Host "  - Asigura-te ca telefonul si laptopul sunt pe ACEEASI retea WiFi" -ForegroundColor White
Write-Host "  - Dezactiveaza VPN-ul pe ambele dispozitive" -ForegroundColor White
Write-Host "  - Verifica ca WiFi-ul nu este in modul 'Guest' sau izolat" -ForegroundColor White
Write-Host ""

Write-Host "=== Pasii Urmatori ===" -ForegroundColor Cyan
Write-Host "1. Ruleaza: npm run start:tunnel" -ForegroundColor Yellow
Write-Host "2. Scaneaza QR-ul cu Expo Go pe telefon" -ForegroundColor Yellow
Write-Host "3. Daca nu functioneaza, incearca: npm run reset" -ForegroundColor Yellow
Write-Host ""

