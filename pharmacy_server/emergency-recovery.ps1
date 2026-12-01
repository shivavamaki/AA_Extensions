Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[Windows.Forms.Application]::EnableVisualStyles()

$ink = [Drawing.ColorTranslator]::FromHtml('#152836')
$panel = [Drawing.ColorTranslator]::FromHtml('#203a4a')
$paper = [Drawing.ColorTranslator]::FromHtml('#e7f5eb')
$mint = [Drawing.ColorTranslator]::FromHtml('#9ce5bc')
$amber = [Drawing.ColorTranslator]::FromHtml('#f7c274')

$form = New-Object Windows.Forms.Form
$form.Text = 'BKN Pharmacy Recovery'
$form.ClientSize = [Drawing.Size]::new(620, 343)
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.StartPosition = 'CenterScreen'
$form.AutoScaleMode = 'Dpi'
$form.BackColor = $ink
$form.ForeColor = $paper
$form.Font = [Drawing.Font]::new('Segoe UI', 10)
$iconPath = Join-Path $PSScriptRoot 'emergency-recovery.ico'
if (Test-Path -LiteralPath $iconPath) {
    $appIcon = [Drawing.Icon]::new($iconPath, 32, 32)
    $form.Icon = $appIcon
}

function Add-Control($Control, $X, $Y, $Width, $Height) {
    $Control.SetBounds($X, $Y, $Width, $Height)
    $form.Controls.Add($Control)
    $Control
}

function Add-Label($Text, $X, $Y, $Width, $Height) {
    $label = New-Object Windows.Forms.Label
    $label.Text = $Text
    Add-Control $label $X $Y $Width $Height
}

$spritePath = Join-Path $PSScriptRoot 'www\static\workstation-characters\maprang.png'
if (Test-Path -LiteralPath $spritePath) {
    $sprite = [Drawing.Image]::FromFile($spritePath)
    $spritePanel = Add-Control (New-Object Windows.Forms.Panel) 26 19 62 68
    $spritePanel.Add_Paint({
        param($sender, $eventArgs)
        $eventArgs.Graphics.InterpolationMode = 'NearestNeighbor'
        $eventArgs.Graphics.PixelOffsetMode = 'Half'
        $scale = [Math]::Min($sender.Width / $sprite.Width, $sender.Height / $sprite.Height)
        $width = [int]($sprite.Width * $scale)
        $height = [int]($sprite.Height * $scale)
        $rect = [Drawing.Rectangle]::new(
            [int](($sender.Width - $width) / 2), [int](($sender.Height - $height) / 2), $width, $height)
        $eventArgs.Graphics.DrawImage($sprite, $rect)
    })
}

$title = Add-Label 'Pharmacy recovery' 105 22 480 34
$title.Font = [Drawing.Font]::new('Consolas', 20, [Drawing.FontStyle]::Bold)
$title.ForeColor = $mint
$summary = Add-Label 'Turn on the Windows proxy and restart the pharmacy server.' 107 61 480 26
$summary.AutoEllipsis = $true

$fixButton = New-Object Windows.Forms.Button
$fixButton.Text = 'Fix'
$fixButton.FlatStyle = 'Flat'
$fixButton.BackColor = $amber
$fixButton.ForeColor = $ink
$null = Add-Control $fixButton 26 105 568 40

$null = Add-Label 'Activity' 26 159 568 24
$log = New-Object Windows.Forms.TextBox
$log.Multiline = $true
$log.ReadOnly = $true
$log.ScrollBars = 'Vertical'
$log.BackColor = $panel
$log.ForeColor = $paper
$log.Font = [Drawing.Font]::new('Consolas', 10)
$null = Add-Control $log 26 183 568 134

$events = New-Object 'System.Collections.Concurrent.ConcurrentQueue[string]'
$workerPath = Join-Path $PSScriptRoot 'recovery-actions.ps1'
$timer = New-Object Windows.Forms.Timer
$timer.Interval = 150

function Start-Recovery {
    $summary.Text = 'Starting recovery...'
    $log.Clear()
    $fixButton.Enabled = $false
    $script:worker = [PowerShell]::Create()
    $null = $worker.AddScript({
        param($Path, $Events)
        . $Path
        Invoke-RecoveryAction $Events
    }).AddArgument($workerPath).AddArgument($events)
    $script:pending = $worker.BeginInvoke()
    $timer.Start()
}

$timer.Add_Tick({
    $line = ''
    while ($events.TryDequeue([ref]$line)) {
        $log.AppendText($line + [Environment]::NewLine)
        $summary.Text = $line.Substring(10)
    }
    if ($pending.IsCompleted -and $events.IsEmpty) {
        $timer.Stop()
        try {
            $null = $worker.EndInvoke($pending)
            if ($worker.HadErrors) { throw $worker.Streams.Error[0] }
        } catch {
            $summary.Text = 'Recovery action could not run. See Activity.'
            $log.AppendText($_.Exception.Message + [Environment]::NewLine)
        } finally {
            $worker.Dispose()
            $script:pending = $null
            $fixButton.Enabled = $true
        }
    }
})

$fixButton.Add_Click({ Start-Recovery })
$form.Add_FormClosing({
    param($sender, $eventArgs)
    if ($pending) { $eventArgs.Cancel = $true }
})
$null = $form.ShowDialog()
$timer.Dispose()
$form.Dispose()
if ($appIcon) { $appIcon.Dispose() }
if ($sprite) { $sprite.Dispose() }
