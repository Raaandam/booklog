$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

$expoCli = Join-Path $PSScriptRoot 'node_modules\expo\bin\cli'
if (-not (Test-Path -LiteralPath $expoCli)) {
    throw 'Run npm ci in the Book-log folder to install the project dependencies.'
}

# Windows may have several Node installations on PATH.
$mobileNode = Get-Command node.exe -All | Where-Object {
    $version = [version]((& $_.Source --version).TrimStart('v'))
    ($version.Major -eq 22 -and $version.Minor -ge 13) -or
        ($version.Major -eq 24 -and $version.Minor -ge 3) -or $version.Major -ge 26
} | Select-Object -First 1
if (-not $mobileNode) {
    throw 'Use Node 22.13+ (22.x), Node 24.3+ (24.x), or Node 26+.'
}

$env:Path = (Split-Path -Parent $mobileNode.Source) + ';' + $env:Path
if (-not $env:REACT_NATIVE_PACKAGER_HOSTNAME) {
    $wifiAddress = & $mobileNode.Source -e "const wifi = require('node:os').networkInterfaces()['Wi-Fi'] || []; console.log(wifi.find(addr => addr.family === 'IPv4' && !addr.internal)?.address || '')"
    if ($wifiAddress) { $env:REACT_NATIVE_PACKAGER_HOSTNAME = $wifiAddress }
}
& $mobileNode.Source $expoCli start --go --lan @args
exit $LASTEXITCODE
