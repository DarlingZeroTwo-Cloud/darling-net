# darling-net Windows 一键安装（管理员 PowerShell）
$ErrorActionPreference = 'Stop'
$SITE = 'https://net.darling02.de5.net'
$RAW = "$SITE/raw"
$REPO = 'DarlingZeroTwo-Cloud/darling-net'
$GH = 'https://gh.darling02.de5.net'
$DIR = "$env:USERPROFILE\opt\darling-net"
$env:DARLING_NET_CONFIG = "$env:USERPROFILE\.config\darling-net"
$PORTAL = $SITE

if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Write-Host "请用管理员身份运行 PowerShell" -ForegroundColor Red; exit 1
}
New-Item -ItemType Directory -Force -Path "$DIR\daemon" | Out-Null
Set-Location $DIR

Write-Host "==> 下载程序文件"
Invoke-WebRequest -Uri "$RAW/darling_net_ctl.py" -OutFile "$DIR\darling_net_ctl.py" -UseBasicParsing
Invoke-WebRequest -Uri "$RAW/daemon/daemon.py" -OutFile "$DIR\daemon\daemon.py" -UseBasicParsing

Write-Host "==> 下载核心引擎"
$zip = "$DIR\core.zip"
try { Invoke-WebRequest -Uri "$GH/$REPO/releases/download/v1.0.0/engine-windows-x86_64.zip" -OutFile $zip -UseBasicParsing } catch {
  try { Invoke-WebRequest -Uri "$GH/$REPO/releases/latest/download/engine-windows-x86_64.zip" -OutFile $zip -UseBasicParsing } catch {}
}
if (Test-Path $zip) { Expand-Archive -Path $zip -DestinationPath $DIR -Force }

$py = Get-Command python -ErrorAction SilentlyContinue
if (-not $py) { Write-Host "请先安装 Python 3.10+" -ForegroundColor Red; exit 1 }

Write-Host "==> 创建开机自启任务"
$action = New-ScheduledTaskAction -Execute 'python.exe' -Argument "`"$DIR\daemon\daemon.py`"" -WorkingDirectory $DIR
$trigger = New-ScheduledTaskTrigger -AtStartup
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
if (-not [Environment]::GetEnvironmentVariable('DARLING_PORTAL','Machine')) {
  [Environment]::SetEnvironmentVariable('DARLING_PORTAL',$PORTAL,'Machine')
}
$userPath = [Environment]::GetEnvironmentVariable('Path','User')
if ($userPath -notlike "*$DIR*") {
  [Environment]::SetEnvironmentVariable('Path',"$userPath;$DIR",'User')
}
$env:Path = "$DIR;$env:Path"
@"
@echo off
python "%~dp0darling_net_ctl.py" %*
"@ | Set-Content -Path "$DIR\darling-net.cmd" -Encoding ASCII
Unregister-ScheduledTask -TaskName 'darling-net' -Confirm:$false -ErrorAction SilentlyContinue
Register-ScheduledTask -TaskName 'darling-net' -Action $action -Trigger $trigger -Settings $settings -User "$env:USERNAME" -RunLevel Highest | Out-Null
Start-ScheduledTask -TaskName 'darling-net'
Write-Host "==> 完成。运行: darling-net login" -ForegroundColor Green
Write-Host "    管理面板: $PORTAL/admin"
