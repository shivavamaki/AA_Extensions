param(
    [string]$AssignedStaff = 'IPD_Mobile',
    [int]$Port = 8765,
    [switch]$ResetSecret
)
$ErrorActionPreference = 'Stop'
$credentialFolder = Join-Path $env:LOCALAPPDATA 'BKNPharmacy'
$credentialPath = Join-Path $credentialFolder 'mobile-bridge-secret.dpapi'
if ((Test-Path -LiteralPath $credentialPath) -and -not $ResetSecret) {
    try {
        $protectedSecret = ConvertTo-SecureString (Get-Content -LiteralPath $credentialPath -Raw).Trim()
    } catch {
        throw 'Cannot read the stored secret under this Windows account. Run this launcher with -ResetSecret.'
    }
} else {
    $protectedSecret = Read-Host 'Enter the existing Cloudflare BRIDGE_SECRET (saved encrypted for this Windows account)' -AsSecureString
}
$plainSecret = [System.Net.NetworkCredential]::new('', $protectedSecret).Password
if ($plainSecret.Length -lt 32) { throw 'The bridge secret must have at least 32 characters.' }
if (-not (Test-Path -LiteralPath $credentialPath) -or $ResetSecret) {
    New-Item -ItemType Directory -Path $credentialFolder -Force | Out-Null
    $protectedSecret | ConvertFrom-SecureString | Set-Content -LiteralPath $credentialPath -Encoding ascii
}
$previousSecret = $env:BRIDGE_SECRET
$previousStaff = $env:BKN_MOBILE_ASSIGNED_STAFF
try {
    $env:BRIDGE_SECRET = $plainSecret
    $env:BKN_MOBILE_ASSIGNED_STAFF = $AssignedStaff
    $plainSecret = $null
    Write-Host "Starting pharmacy server with automatic mobile packages assigned to: $AssignedStaff"
    Write-Host 'Keep this server running. First Check allocation clicks will queue mobile packages automatically.'
    & python -u (Join-Path $PSScriptRoot 'bkn_ks_server.py') --port $Port
} finally {
    $env:BRIDGE_SECRET = $previousSecret
    $env:BKN_MOBILE_ASSIGNED_STAFF = $previousStaff
    $plainSecret = $null
}
