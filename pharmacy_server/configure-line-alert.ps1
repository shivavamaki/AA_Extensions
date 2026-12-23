param([switch]$Pair)

$ErrorActionPreference = 'Stop'
$folder = Join-Path $env:LOCALAPPDATA 'BKNPharmacy\alerts'
$tokenPath = Join-Path $folder 'line-token.dpapi'
$groupPath = Join-Path $folder 'line-group.txt'
$gateway = Join-Path $env:LOCALAPPDATA 'BKNPharmacy\mobile-alert-gateway'
$wrangler = Join-Path $gateway 'node_modules\wrangler\bin\wrangler.js'
$relay = (Get-Content -LiteralPath (Join-Path $folder 'relay-url.txt') -Raw).Trim()
$bridgeSecure = ConvertTo-SecureString (Get-Content -LiteralPath (Join-Path $folder 'relay-secret.dpapi') -Raw).Trim()
$bridge = [System.Net.NetworkCredential]::new('', $bridgeSecure).Password
$bridgeHeaders = @{ Authorization = "Bearer $bridge" }

if ($Pair) {
    $channelSecret = Read-Host 'Enter the LINE channel secret from Basic settings' -AsSecureString
    $plain = [System.Net.NetworkCredential]::new('', $channelSecret).Password
    if ($plain -cnotmatch '^[a-f0-9]{32}$') { throw 'Invalid LINE channel secret format.' }
    Push-Location $gateway
    try {
        $plain | & node $wrangler secret put LINE_CHANNEL_SECRET
        if ($LASTEXITCODE -ne 0) { throw 'Could not configure the LINE webhook secret.' }
    } finally {
        Pop-Location
        $plain = $null
        $channelSecret.Dispose()
    }
    Write-Host "Set the LINE Messaging API Webhook URL to $relay/line/webhook"
    Write-Host 'Click Verify, enable Use webhook and Allow bot to join group chats, then invite the OA to your dedicated group.'
    Read-Host 'Press Enter when the bot has joined the group' | Out-Null
    $pair = Invoke-RestMethod -Uri "$relay/bridge/line-pair" -Method Post -Headers $bridgeHeaders -ContentType 'application/json' -Body '{}'
    Write-Host "Send this exact message to the dedicated LINE group within 10 minutes: BKN LINK $($pair.code)"
    $started = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() - 10000
    do {
        Read-Host 'Press Enter after sending the group link message' | Out-Null
        $state = Invoke-RestMethod -Uri "$relay/bridge/line-state" -Headers $bridgeHeaders
        if ($state.groupId -and $state.pairedAt -ge $started) { break }
        if ([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() -ge $pair.expiresAt) { throw 'Pairing expired. Run this script with -Pair again.' }
        Write-Host 'Group has not linked yet. Check the bot and webhook settings.'
    } while ($true)
    $groupId = $state.groupId
    $secureToken = Read-Host 'Enter the channel access token from Messaging API (issue a long-lived token if needed)' -AsSecureString
    $token = [System.Net.NetworkCredential]::new('', $secureToken).Password
    $lineHeaders = @{ Authorization = "Bearer $token" }
    $quota = Invoke-RestMethod -Uri 'https://api.line.me/v2/bot/message/quota' -Headers $lineHeaders
    $member = Invoke-RestMethod -Uri "https://api.line.me/v2/bot/group/$groupId/members/count" -Headers $lineHeaders
    if ($quota.type -ne 'limited' -or $quota.value -ne 300) { throw 'This account does not have the expected 300-message free allowance.' }
    if ($member.count -lt 1) { throw 'The LINE group has no recipients.' }
    New-Item -ItemType Directory -Path $folder -Force | Out-Null
    $secureToken | ConvertFrom-SecureString | Set-Content -LiteralPath $tokenPath -Encoding ascii
    $groupId | Set-Content -LiteralPath $groupPath -Encoding ascii
    Write-Host "Verified LINE free plan and group with $($member.count) members. No test message has been sent."
} else {
    $secureToken = ConvertTo-SecureString (Get-Content -LiteralPath $tokenPath -Raw).Trim()
    $token = [System.Net.NetworkCredential]::new('', $secureToken).Password
    $groupId = (Get-Content -LiteralPath $groupPath -Raw).Trim()
}
$env:BKN_LINE_CHANNEL_TOKEN = $token
$env:BKN_LINE_GROUP_ID = $groupId
$env:BKN_ALERT_RELAY_URL = $relay
$env:BKN_ALERT_RELAY_SECRET = $bridge
$secureToken.Dispose()
$bridgeSecure.Dispose()
Write-Host 'LINE alert configuration is ready. Restart the pharmacy server at the planned restart, then send a test from Manage alerts.'
