$backend = (Resolve-Path (Join-Path $PSScriptRoot '..\..\backend')).Path
New-Item -ItemType Directory -Force -Path (Join-Path $backend 'logs') | Out-Null
Set-Location $backend

# cmd.exe redirection keeps node's UTF-8 output; PowerShell 5.1 would rewrite it as UTF-16.
# shortcut: backend.log grows without rotation, add rotation if it gets large.
& cmd.exe /c 'node src\server.js >> logs\backend.log 2>&1'
exit $LASTEXITCODE
