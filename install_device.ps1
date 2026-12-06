param(
    [int]$TimeoutSeconds = 300,
    [string]$Apk = (Join-Path $PSScriptRoot 'app\build\outputs\apk\debug\app-debug.apk'),
    [string]$PackageName = 'com.orbitlearn.education.preview'
)

$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$adb = Join-Path $sdk 'platform-tools\adb.exe'

if (-not (Test-Path $adb)) {
    Write-Error "adb not found at $adb. Set ANDROID_HOME to your Android SDK folder."
    exit 1
}
if (-not (Test-Path $Apk)) {
    Write-Error "APK not found at $Apk. Build it first with: .\gradlew assembleDebug"
    exit 1
}

Write-Output "Watching for a mobile device to install the latest APK ($Apk)..."

for ($i = 0; $i -lt $TimeoutSeconds; $i++) {
    $lines = & $adb devices
    foreach ($line in $lines) {
        if ($line -match '^(\S+)\s+unauthorized$') {
            Write-Output "[$i s] Phone $($matches[1]) detected but UNAUTHORIZED. Please tap 'Allow USB debugging' on your phone screen."
        } elseif ($line -match '^(\S+)\s+device$') {
            $devId = $matches[1]
            Write-Output "Connected device found: $devId"
            Write-Output "Installing latest APK..."
            $res = (& $adb -s $devId install -r -d $Apk) -join "`n"
            Write-Output "Install output: $res"
            if ($LASTEXITCODE -ne 0 -or $res -notmatch 'Success') {
                Write-Error "APK install failed on $devId."
                exit 1
            }
            Start-Sleep -Milliseconds 1000
            Write-Output "Launching OrbitLearn on device..."
            & $adb -s $devId shell monkey -p $PackageName -c android.intent.category.LAUNCHER 1 | Out-Null
            Write-Output "APP_SUCCESSFULLY_INSTALLED_AND_LAUNCHED"
            exit 0
        }
    }
    Start-Sleep -Seconds 1
}

Write-Error "No authorized device connected within $TimeoutSeconds seconds."
exit 1
