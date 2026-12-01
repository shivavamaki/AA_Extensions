function Enable-SavedProxy {
    $settings = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings'
    $proxy = Get-ItemProperty -LiteralPath $settings
    if ([string]::IsNullOrWhiteSpace($proxy.ProxyServer)) {
        throw 'Windows has no saved manual proxy address. Set it in Windows Proxy settings first.'
    }
    if (-not ('BknRecovery.Proxy' -as [type])) {
        Add-Type -TypeDefinition @"
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
namespace BknRecovery {
    public static class Proxy {
        [StructLayout(LayoutKind.Sequential)]
        private struct Option { public int Id; public IntPtr Value; }
        [StructLayout(LayoutKind.Sequential)]
        private struct List { public int Size; public IntPtr Connection; public int Count; public int Error; public IntPtr Options; }
        [DllImport("wininet.dll", EntryPoint="InternetQueryOptionW", SetLastError=true)]
        private static extern bool Query(IntPtr handle, int option, ref List list, ref int size);
        [DllImport("wininet.dll", EntryPoint="InternetSetOptionW", SetLastError=true)]
        private static extern bool Set(IntPtr handle, int option, ref List list, int size);
        [DllImport("wininet.dll", EntryPoint="InternetSetOptionW", SetLastError=true)]
        private static extern bool Notify(IntPtr handle, int option, IntPtr buffer, int size);
        public static void Enable() {
            const int PerConnection = 75, Flags = 1, ManualProxy = 2;
            var list = new List { Size = Marshal.SizeOf(typeof(List)), Count = 1 };
            list.Options = Marshal.AllocHGlobal(Marshal.SizeOf(typeof(Option)));
            try {
                var flag = new Option { Id = Flags };
                Marshal.StructureToPtr(flag, list.Options, false);
                int size = list.Size;
                if (!Query(IntPtr.Zero, PerConnection, ref list, ref size)) throw new Win32Exception();
                flag = (Option)Marshal.PtrToStructure(list.Options, typeof(Option));
                if ((flag.Value.ToInt32() & ManualProxy) != 0) return;
                flag.Value = new IntPtr(flag.Value.ToInt32() | ManualProxy);
                Marshal.StructureToPtr(flag, list.Options, false);
                if (!Set(IntPtr.Zero, PerConnection, ref list, list.Size)) throw new Win32Exception();
                if (!Notify(IntPtr.Zero, 39, IntPtr.Zero, 0)) throw new Win32Exception();
                if (!Notify(IntPtr.Zero, 37, IntPtr.Zero, 0)) throw new Win32Exception();
            } finally {
                Marshal.FreeHGlobal(list.Options);
            }
        }
    }
}
"@
    }
    [BknRecovery.Proxy]::Enable()
    $current = Get-ItemProperty -LiteralPath $settings
    if ($current.ProxyEnable -ne 1 -or $current.ProxyServer -ne $proxy.ProxyServer -or $current.ProxyOverride -ne $proxy.ProxyOverride) {
        throw 'Could not verify the saved proxy and its exceptions after enabling it.'
    }
}

function Get-PharmacyListener {
    @(Get-NetTCPConnection -State Listen | Where-Object LocalPort -eq 8765 |
        Select-Object -ExpandProperty OwningProcess -Unique)
}

function Test-Pharmacy([string]$Route = '/ping') {
    try {
        # HttpWebRequest gives the local readiness check a bounded timeout.
        $request = [Net.HttpWebRequest][Net.WebRequest]::Create("http://127.0.0.1:8765$Route")
        $request.Proxy = $null
        $request.Timeout = 2500
        $request.ReadWriteTimeout = 2500
        $response = $request.GetResponse()
        try {
            $reader = New-Object IO.StreamReader($response.GetResponseStream())
            try { $reader.ReadToEnd() | ConvertFrom-Json } finally { $reader.Dispose() }
        } finally { $response.Dispose() }
    } catch { $null }
}

function Restart-LocalPharmacy {
    param([scriptblock]$Status)
    $folder = '\\10.134.10.70\Pharmacy\EXT\pharmacy_server'
    $scriptPath = Join-Path $folder 'bkn_ks_server.py'
    if (!(Get-NetIPAddress -AddressFamily IPv4 -IPAddress '10.134.110.81' -ErrorAction SilentlyContinue)) {
        throw 'This PC does not have the pharmacy server address.'
    }
    if (!(Test-Path -LiteralPath $scriptPath -PathType Leaf) -or
        !(Test-Path -LiteralPath (Join-Path $folder 'data') -PathType Container)) {
        throw 'The production server files or data share are unavailable. The running server was left alone.'
    }

    $owners = @(Get-PharmacyListener)
    if ($owners.Count -gt 1) { throw 'More than one process owns port 8765.' }
    $python = (Get-Command python.exe -CommandType Application | Select-Object -First 1).Source
    $existing = $null
    if ($owners.Count -eq 1) {
        $existing = Get-Process -Id $owners[0]
        $owner = Get-CimInstance Win32_Process -Filter ("ProcessId={0}" -f $existing.Id)
        $identity = Invoke-CimMethod -InputObject $owner -MethodName GetOwner
        $account = [Security.Principal.WindowsIdentity]::GetCurrent().Name
        $relative = '(?:\.\\)?bkn_ks_server\.py'
        $absolute = [regex]::Escape($scriptPath)
        $pattern = '^\s*(?:"[^"]+python(?:[\d.]*)?\.exe"|[^\s"]*python(?:[\d.]*)?\.exe)\s+(?:-u\s+)?(?:"(?:' + $relative + '|' + $absolute + ')"|(?:' + $relative + '|' + $absolute + '))(?:\s+--port\s+8765)?\s*$'
        if ($identity.ReturnValue -ne 0 -or "$($identity.Domain)\$($identity.User)" -ne $account -or
            $owner.Name -notmatch '^python[\d.]*\.exe$' -or $owner.CommandLine -notmatch $pattern) {
            throw 'Port 8765 belongs to a process that could not be verified as this user''s pharmacy server.'
        }
        # Open and retain the exact process handle before checking the listener again.
        $null = $existing.Handle
    }

    try {
        & $Status 'Checking Python and the production server files...'
        & $python -c 'import sys, tokenize; p=sys.argv[1]; compile(tokenize.open(p).read(), p, ''exec'')' $scriptPath 2>$null
        if ($LASTEXITCODE -ne 0) { throw 'Python could not read or compile the server script. The existing server was left alone.' }
        if ($existing) {
            if ($existing.HasExited -or $existing.Id -notin @(Get-PharmacyListener)) {
                throw 'The server listener changed during recovery. Run Fix again.'
            }
            & $Status 'Stopping the verified pharmacy server process...'
            $existing.Kill()
            if (!$existing.WaitForExit(10000)) { throw 'The pharmacy server process did not stop.' }
        } else {
            & $Status 'Pharmacy server is stopped. Starting it now...'
        }
        if (@(Get-PharmacyListener).Count) { throw 'Port 8765 is still occupied. No second server was started.' }

        & $Status 'Starting the pharmacy server in a visible terminal...'
        $previousDemoFlag = $env:BKN_ADR_AI_DEMO
        try {
            $env:BKN_ADR_AI_DEMO = '1'
            $child = Start-Process -FilePath $python -ArgumentList ('-u "' + $scriptPath + '"') `
                -WorkingDirectory $folder -WindowStyle Normal -PassThru
        } finally {
            $env:BKN_ADR_AI_DEMO = $previousDemoFlag
        }
        try {
            $deadline = (Get-Date).AddSeconds(30)
            do {
                $ping = Test-Pharmacy
                if ($ping.ok -eq $true -and $ping.server -eq 'BKN KS Server') {
                    $iv = Test-Pharmacy '/api/iv-worklist/capabilities'
                    if ($iv.orderMonitoring -eq $true -and 'resolve-duplicate' -in $iv.actions) {
                        $activeOwners = @(Get-PharmacyListener)
                        if ($activeOwners.Count -ne 1 -or $activeOwners[0] -ne $child.Id) {
                            throw 'A different process answered on port 8765. The new server could not be verified.'
                        }
                        & $Status ("Pharmacy server and IV Worklist are responding (PID {0})." -f $child.Id)
                        return
                    }
                }
                Start-Sleep -Milliseconds 500
            } while ((Get-Date) -lt $deadline)
            throw 'The launch did not pass the local pharmacy server and IV Worklist checks.'
        } finally { $child.Dispose() }
    } finally { if ($existing) { $existing.Dispose() } }
}

function Invoke-RecoveryAction($Events) {
    $ErrorActionPreference = 'Stop'
    $status = { param($message) $Events.Enqueue(('{0:HH:mm:ss}  {1}' -f (Get-Date), $message)) }
    $lock = [Threading.Mutex]::new($false, 'Global\BKNPharmacyRecovery')
    $acquired = $false
    try {
        try { $acquired = $lock.WaitOne(0) }
        catch [Threading.AbandonedMutexException] { $acquired = $true }
        if (!$acquired) { throw 'A recovery action is already running on this PC.' }
        $failed = $false
        try {
            & $status 'Turning on the saved Windows proxy...'
            Enable-SavedProxy
            & $status 'Windows manual proxy is on.'
        } catch {
            $failed = $true
            & $status ("Proxy: {0}" -f $_.Exception.Message)
        }
        try { Restart-LocalPharmacy $status }
        catch {
            $failed = $true
            & $status ("Server: {0}" -f $_.Exception.Message)
        }
        if ($failed) { & $status 'Fix finished with an issue. See Activity.' }
        else { & $status 'Fix complete. Proxy is on and pharmacy server is online.' }
    } catch { & $status $_.Exception.Message }
    finally {
        if ($acquired) { $lock.ReleaseMutex() }
        $lock.Dispose()
    }
}
