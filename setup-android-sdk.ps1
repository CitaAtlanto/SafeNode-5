# Android SDK Setup Script pentru Expo
# Ruleaza acest script ca Administrator

Write-Host "=== Android SDK Setup pentru Expo ===" -ForegroundColor Cyan
Write-Host ""

# Verifica daca ruleaza ca Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "ATENTIE: Ruleaza acest script ca Administrator!" -ForegroundColor Yellow
    Write-Host "   Click dreapta pe PowerShell -> Run as Administrator" -ForegroundColor Yellow
    Write-Host ""
    $continue = Read-Host "Vrei sa continui oricum? (y/n)"
    if ($continue -ne "y") {
        exit
    }
}

# Verifica daca Android Studio este instalat
Write-Host "Cautand Android Studio..." -ForegroundColor Yellow
$androidStudioPaths = @(
    "$env:LOCALAPPDATA\Android\Sdk",
    "$env:ProgramFiles\Android\Android Studio",
    "$env:ProgramFiles(x86)\Android\Android Studio",
    "C:\Android\Sdk"
)

$sdkPath = $null
foreach ($path in $androidStudioPaths) {
    if (Test-Path "$path\platform-tools\adb.exe") {
        $sdkPath = $path
        Write-Host "Gasit Android SDK la: $sdkPath" -ForegroundColor Green
        break
    }
}

if (-not $sdkPath) {
    Write-Host "Android SDK nu a fost gasit!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Trebuie sa instalezi Android Studio:" -ForegroundColor Yellow
    Write-Host "   1. Mergi pe: https://developer.android.com/studio" -ForegroundColor Cyan
    Write-Host "   2. Descarca si instaleaza Android Studio" -ForegroundColor Cyan
    Write-Host "   3. Ruleaza acest script din nou dupa instalare" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "SAU" -ForegroundColor Yellow
    Write-Host ""
    $customPath = Read-Host "Introdu manual calea catre Android SDK (sau Enter pentru a iesi)"
    if ($customPath -and (Test-Path "$customPath\platform-tools\adb.exe")) {
        $sdkPath = $customPath
        Write-Host "Folosind SDK de la: $sdkPath" -ForegroundColor Green
    } else {
        Write-Host "Calea introdusa nu este valida sau nu contine Android SDK" -ForegroundColor Red
        exit 1
    }
}

# Seteaza variabilele de mediu
Write-Host ""
Write-Host "Setand variabilele de mediu..." -ForegroundColor Yellow

[System.Environment]::SetEnvironmentVariable('ANDROID_HOME', $sdkPath, 'User')
[System.Environment]::SetEnvironmentVariable('ANDROID_SDK_ROOT', $sdkPath, 'User')

Write-Host "ANDROID_HOME setat la: $sdkPath" -ForegroundColor Green

# Adauga in PATH
$currentPath = [System.Environment]::GetEnvironmentVariable('Path', 'User')
$pathsToAdd = @(
    "$sdkPath\platform-tools",
    "$sdkPath\tools",
    "$sdkPath\tools\bin"
)

$newPath = $currentPath
foreach ($pathToAdd in $pathsToAdd) {
    if ($newPath -notlike "*$pathToAdd*") {
        $newPath = "$pathToAdd;$newPath"
        Write-Host "Adaugat in PATH: $pathToAdd" -ForegroundColor Green
    } else {
        Write-Host "Deja in PATH: $pathToAdd" -ForegroundColor Gray
    }
}

[System.Environment]::SetEnvironmentVariable('Path', $newPath, 'User')

# Actualizeaza PATH in sesiunea curenta
$env:ANDROID_HOME = $sdkPath
$env:ANDROID_SDK_ROOT = $sdkPath
$env:Path = "$sdkPath\platform-tools;$sdkPath\tools;$sdkPath\tools\bin;$env:Path"

# Verifica Java
Write-Host ""
Write-Host "Verificand Java..." -ForegroundColor Yellow
try {
    $javaVersion = java -version 2>&1
    Write-Host "Java gasit!" -ForegroundColor Green
    Write-Host $javaVersion
} catch {
    Write-Host "Java nu este instalat sau nu este in PATH" -ForegroundColor Yellow
    Write-Host "   Android SDK necesita Java JDK" -ForegroundColor Yellow
    Write-Host "   Descarca de la: https://adoptium.net/" -ForegroundColor Cyan
}

# Verifica adb
Write-Host ""
Write-Host "Verificand adb..." -ForegroundColor Yellow
try {
    $adbVersion = adb version
    Write-Host "adb functioneaza!" -ForegroundColor Green
    Write-Host $adbVersion
} catch {
    Write-Host "adb nu functioneaza inca" -ForegroundColor Red
    Write-Host "   Restart terminal-ul si incearca din nou" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "=== Setup Complet ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "IMPORTANT:" -ForegroundColor Yellow
Write-Host "   1. RESTART terminal-ul (inchide si deschide din nou)" -ForegroundColor White
Write-Host "   2. Verifica cu: adb version" -ForegroundColor White
Write-Host "   3. Ruleaza: npx expo run:android" -ForegroundColor White
Write-Host ""
