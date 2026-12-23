param(
    [string]$GatewayUrl,
    [switch]$ResetSecret
)

$ErrorActionPreference = 'Stop'
$folder = Join-Path $env:LOCALAPPDATA 'BKNPharmacy\alerts'
$urlPath = Join-Path $folder 'relay-url.txt'
$secretPath = Join-Path $folder 'relay-secret.dpapi'

if (-not $GatewayUrl) {
    if (Test-Path -LiteralPath $urlPath) {
        $GatewayUrl = (Get-Content -LiteralPath $urlPath -Raw).Trim()
    } else {
        $GatewayUrl = Read-Host 'Enter the deployed alert gateway HTTPS origin'
    }
}
$uri = $null
if (-not [Uri]::TryCreate($GatewayUrl, [UriKind]::Absolute, [ref]$uri) -or $uri.Scheme -ne 'https' -or
    -not $uri.Host -or $uri.UserInfo -or $uri.AbsolutePath -ne '/' -or $uri.Query -or $uri.Fragment) {
    throw 'Enter the HTTPS gateway origin only, for example https://bkn-mobile-alert-gateway.example.workers.dev'
}

if ((Test-Path -LiteralPath $secretPath) -and -not $ResetSecret) {
    try { $secureSecret = ConvertTo-SecureString (Get-Content -LiteralPath $secretPath -Raw).Trim() }
    catch { throw 'Cannot read the stored alert bridge secret under this Windows account. Run with -ResetSecret.' }
} else {
    $secureSecret = Read-Host 'Enter ALERT_BRIDGE_SECRET (saved using Windows DPAPI)' -AsSecureString
}

$plainSecret = [System.Net.NetworkCredential]::new('', $secureSecret).Password
try {
    if ($plainSecret -cnotmatch '^[a-f0-9]{64}$') { throw 'The alert bridge secret must contain exactly 64 lowercase hex characters.' }
    New-Item -ItemType Directory -Path $folder -Force | Out-Null
    $uri.GetLeftPart([UriPartial]::Authority) | Set-Content -LiteralPath $urlPath -Encoding utf8
    if (-not (Test-Path -LiteralPath $secretPath) -or $ResetSecret) {
        $secureSecret | ConvertFrom-SecureString | Set-Content -LiteralPath $secretPath -Encoding ascii
    }
    $env:BKN_ALERT_RELAY_URL = $uri.GetLeftPart([UriPartial]::Authority)
    $env:BKN_ALERT_RELAY_SECRET = $plainSecret
    Write-Host "LINE acknowledgement gateway environment prepared for $($env:BKN_ALERT_RELAY_URL)"
    Write-Host 'Start the existing pharmacy server from this same PowerShell window at its planned restart.'
} finally {
    $plainSecret = $null
    $secureSecret.Dispose()
}
