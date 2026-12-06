param([int]$Port = 4173)

$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\app\src\main\assets\www'))
$mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'
  '.js' = 'text/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.svg' = 'image/svg+xml'
  '.png' = 'image/png'
  '.jpg' = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.webp' = 'image/webp'
  '.ico' = 'image/x-icon'
}

$listener = [Net.HttpListener]::new()
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
$listener.Start()
Write-Output "OrbitLearn preview: http://127.0.0.1:$Port/"

try {
  while ($listener.IsListening) {
    $context = $listener.GetContext()
    try {
      $relative = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath.TrimStart('/'))
      if (-not $relative) { $relative = 'index.html' }
      $path = [IO.Path]::GetFullPath((Join-Path $root $relative))

      if (-not $path.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -or -not [IO.File]::Exists($path)) {
        $context.Response.StatusCode = 404
        $bytes = [Text.Encoding]::UTF8.GetBytes('Not found')
      } else {
        $context.Response.StatusCode = 200
        $extension = [IO.Path]::GetExtension($path).ToLowerInvariant()
        $context.Response.ContentType = if ($mime.ContainsKey($extension)) { $mime[$extension] } else { 'application/octet-stream' }
        $context.Response.Headers['Cache-Control'] = 'no-cache'
        $bytes = [IO.File]::ReadAllBytes($path)
      }

      $context.Response.ContentLength64 = $bytes.Length
      if ($context.Request.HttpMethod -ne 'HEAD') {
        $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      }
      $context.Response.OutputStream.Close()
    } catch {
      Write-Host "Request error: $_"
      try { $context.Response.Abort() } catch {}
    }
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
