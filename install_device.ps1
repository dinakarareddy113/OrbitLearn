$adb = "C:\Users\csdin\AppData\Local\Android\Sdk\platform-tools\adb.exe"
$apk = "c:\Projects\OrbitLearn\app\build\outputs\apk\debug\app-debug.apk"
Write-Output "Watching for mobile device to install latest APK ($apk)..."

for ($i = 0; $i -lt 300; $i++) {
    $lines = & $adb devices
    $matched = $false
    foreach ($line in $lines) {
        if ($line -match '^(\S+)\s+unauthorized$') {
            $devId = $matches[1]
            Write-Output "[$i s] Phone $devId detected but UNAUTHORIZED. Please tap 'Allow USB debugging' on your phone screen."
        } elseif ($line -match '^(\S+)\s+device$') {
            $devId = $matches[1]
            Write-Output "Connected device found: $devId"
            Write-Output "Installing latest APK..."
            $res = & $adb -s $devId install -r -d $apk
            Write-Output "Install output: $res"
            Start-Sleep -Milliseconds 1000
            Write-Output "Launching OrbitLearn on device..."
            & $adb -s $devId shell monkey -p com.orbitlearn.education.preview -c android.intent.category.LAUNCHER 1
            Write-Output "APP_SUCCESSFULLY_INSTALLED_AND_LAUNCHED"
            $matched = $true
            break
        }
    }
    if ($matched) { break }
    Start-Sleep -Seconds 1
}
