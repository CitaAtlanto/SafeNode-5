# Setup Android SDK pentru Expo

## 🔴 Problema

```
Failed to resolve the Android SDK path
'adb' is not recognized as an internal or external command
```

Aceasta înseamnă că Android SDK nu este instalat sau nu este în PATH.

---

## ✅ Soluție Rapidă

### Opțiunea 1: Instalează Android Studio (Recomandat)

1. **Descarcă Android Studio:**
   - Mergi pe: https://developer.android.com/studio
   - Descarcă versiunea pentru Windows
   - Instalează (va instala automat Android SDK)

2. **După instalare:**
   - Deschide Android Studio
   - Mergi la: **File → Settings → Appearance & Behavior → System Settings → Android SDK**
   - Verifică că SDK Location este: `C:\Users\Cristi\AppData\Local\Android\Sdk`
   - Dacă nu, notează locația reală

3. **Setează variabilele de mediu:**

   **Windows PowerShell (ca Administrator):**
   ```powershell
   # Găsește locația SDK
   $sdkPath = "$env:LOCALAPPDATA\Android\Sdk"
   
   # Setează ANDROID_HOME
   [System.Environment]::SetEnvironmentVariable('ANDROID_HOME', $sdkPath, 'User')
   [System.Environment]::SetEnvironmentVariable('ANDROID_SDK_ROOT', $sdkPath, 'User')
   
   # Adaugă în PATH
   $currentPath = [System.Environment]::GetEnvironmentVariable('Path', 'User')
   $newPath = "$sdkPath\platform-tools;$sdkPath\tools;$sdkPath\tools\bin;$currentPath"
   [System.Environment]::SetEnvironmentVariable('Path', $newPath, 'User')
   ```

   **Sau manual:**
   1. Deschide **System Properties** → **Environment Variables**
   2. Adaugă variabile noi:
      - `ANDROID_HOME` = `C:\Users\Cristi\AppData\Local\Android\Sdk`
      - `ANDROID_SDK_ROOT` = `C:\Users\Cristi\AppData\Local\Android\Sdk`
   3. Editează `Path` și adaugă:
      - `%ANDROID_HOME%\platform-tools`
      - `%ANDROID_HOME%\tools`
      - `%ANDROID_HOME%\tools\bin`

4. **Restart PowerShell/Terminal** (important!)

5. **Verifică:**
   ```powershell
   adb version
   ```

---

### Opțiunea 2: Instalează doar Android SDK (fără Android Studio)

1. **Descarcă Command Line Tools:**
   - Mergi pe: https://developer.android.com/studio#command-tools
   - Descarcă "Command line tools only" pentru Windows

2. **Extrage într-un folder:**
   - Creează: `C:\Android\Sdk`
   - Extrage tools în: `C:\Android\Sdk\cmdline-tools\latest`

3. **Instalează SDK:**
   ```powershell
   cd C:\Android\Sdk\cmdline-tools\latest\bin
   .\sdkmanager.bat "platform-tools" "platforms;android-33" "build-tools;33.0.0"
   ```

4. **Setează variabilele de mediu** (ca în Opțiunea 1, dar cu `C:\Android\Sdk`)

---

## 🔍 Verificare

După setup, verifică:

```powershell
# Verifică ANDROID_HOME
echo $env:ANDROID_HOME

# Verifică adb
adb version

# Verifică Java (necesar pentru Android)
java -version
```

---

## 🚀 După Setup

1. **Restart terminal-ul** (important!)
2. **Rulează din nou:**
   ```powershell
   npx expo run:android
   ```

---

## ⚠️ Dacă tot nu funcționează

### Verifică locația SDK:

```powershell
# Caută Android SDK pe sistem
Get-ChildItem -Path "$env:LOCALAPPDATA\Android" -Recurse -Filter "adb.exe" -ErrorAction SilentlyContinue | Select-Object FullName
```

Dacă găsești `adb.exe` într-o altă locație, folosește acea locație pentru `ANDROID_HOME`.

### Exemplu dacă SDK este în altă locație:

```powershell
# Dacă SDK este în C:\Android\Sdk
$sdkPath = "C:\Android\Sdk"
[System.Environment]::SetEnvironmentVariable('ANDROID_HOME', $sdkPath, 'User')
[System.Environment]::SetEnvironmentVariable('ANDROID_SDK_ROOT', $sdkPath, 'User')
```

---

## 📝 Note

- **Java este necesar:** Android SDK necesită Java JDK. Dacă nu ai, instalează:
  - Java JDK 17 (recomandat): https://adoptium.net/
  - Sau folosește Java inclus în Android Studio

- **Restart necesar:** După setarea variabilelor de mediu, **restart terminal-ul** sau **restart Windows**.

- **Expo Go nu funcționează cu Bridgefy:** Trebuie development build (`npx expo run:android`), nu Expo Go.

---

## ✅ Quick Check Script

Rulează acest script pentru a verifica totul:

```powershell
Write-Host "=== Android SDK Check ===" -ForegroundColor Cyan
Write-Host "ANDROID_HOME: $env:ANDROID_HOME"
Write-Host "ANDROID_SDK_ROOT: $env:ANDROID_SDK_ROOT"
Write-Host ""
Write-Host "Checking adb..." -ForegroundColor Yellow
if (Get-Command adb -ErrorAction SilentlyContinue) {
    Write-Host "✅ adb found!" -ForegroundColor Green
    adb version
} else {
    Write-Host "❌ adb NOT found in PATH" -ForegroundColor Red
}
Write-Host ""
Write-Host "Checking Java..." -ForegroundColor Yellow
if (Get-Command java -ErrorAction SilentlyContinue) {
    Write-Host "✅ Java found!" -ForegroundColor Green
    java -version
} else {
    Write-Host "❌ Java NOT found" -ForegroundColor Red
}
```

---

## 🎯 Rezumat

1. **Instalează Android Studio** (cel mai simplu)
2. **Setează ANDROID_HOME** la locația SDK
3. **Adaugă platform-tools în PATH**
4. **Restart terminal**
5. **Verifică cu `adb version`**
6. **Rulează `npx expo run:android`**

Dacă ai probleme, spune-mi ce vezi când rulezi scriptul de verificare!



