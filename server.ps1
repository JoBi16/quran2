$port = 8085
$root = $PSScriptRoot
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Start()
Write-Host "Server running at http://localhost:$port"
Write-Host "Press Ctrl+C to stop"

while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response
    $path = $req.Url.AbsolutePath

    if ($path -eq '/') { $path = '/index.html' }

    $localPath = Join-Path $root $path.TrimStart('/')

    if (-not (Test-Path -LiteralPath $localPath -PathType Leaf)) {
        $dirPath = Join-Path $root ($path.TrimStart('/'))
        $indexInDir = Join-Path $dirPath 'index.html'
        if (Test-Path -LiteralPath $indexInDir -PathType Leaf) {
            $localPath = $indexInDir
        } else {
            $localPath = Join-Path $root 'index.html'
        }
    }

    if (Test-Path -LiteralPath $localPath -PathType Leaf) {
        $ext = [System.IO.Path]::GetExtension($localPath)
        $mime = switch ($ext) {
            '.html' { 'text/html; charset=utf-8' }
            '.css'  { 'text/css; charset=utf-8' }
            '.js'   { 'application/javascript; charset=utf-8' }
            '.png'  { 'image/png' }
            '.jpg'  { 'image/jpeg' }
            '.jpeg' { 'image/jpeg' }
            '.gif'  { 'image/gif' }
            '.svg'  { 'image/svg+xml' }
            '.xml'  { 'application/xml; charset=utf-8' }
            '.ico'  { 'image/x-icon' }
            default { 'application/octet-stream' }
        }
        $bytes = [System.IO.File]::ReadAllBytes($localPath)
        $res.ContentType = $mime
        $res.ContentLength64 = $bytes.Length
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
    } else {
        $res.StatusCode = 404
        $bytes = [Text.Encoding]::UTF8.GetBytes('404 Not Found')
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
    }
    $res.OutputStream.Close()
}
$listener.Stop()
