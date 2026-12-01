@echo off
setlocal
REM Launch BKN Pharmacy Server + Web Pixi dashboard.
REM Default URL: http://127.0.0.1:8765/dashboard
REM CMD cannot use a UNC working directory. Keep launcher paths absolute.
cd /d "%SystemRoot%"

set PORT=8765
set ARGS=%*

:parse_args
if "%~1"=="" goto check_server
if /I "%~1"=="--port" (
  if not "%~2"=="" set PORT=%~2
)
shift
goto parse_args

:check_server
set "BKN_DASHBOARD_URL=http://127.0.0.1:%PORT%"
call :probe
if not errorlevel 1 goto open_dashboard
if "%errorlevel%"=="2" (
  echo Port %PORT% is occupied by a service other than the pharmacy server.
  pause
  exit /b 1
)

start "BKN Pharmacy Server" "%ComSpec%" /d /c call "%~dp0start_server.bat" %ARGS%
for /l %%I in (1,1,10) do (
  call :probe
  if not errorlevel 1 goto open_dashboard
  if errorlevel 2 goto startup_failed
)

:startup_failed
echo Pharmacy server did not respond on port %PORT%.
echo Check the BKN Pharmacy Server window for startup details.
pause
exit /b 1

:open_dashboard
start "" "http://127.0.0.1:%PORT%/dashboard"
exit /b

:probe
powershell.exe -NoLogo -NoProfile -NonInteractive -Command "try { $q = [Net.WebRequest]::Create($env:BKN_DASHBOARD_URL + '/ping'); $q.Proxy = $null; $q.Timeout = 2000; $r = $q.GetResponse(); try { $j = ConvertFrom-Json -InputObject ([IO.StreamReader]::new($r.GetResponseStream()).ReadToEnd()); if ($j.server -eq 'BKN KS Server' -and $j.ok -eq $true) { exit 0 }; exit 2 } finally { $r.Dispose() } } catch [Net.WebException] { if ($_.Exception.Response) { exit 2 }; exit 1 } catch { exit 2 }"
exit /b %errorlevel%
