param(
  [string]$ExePath = ""
)

$ErrorActionPreference = "Stop"

# Auto-locate built or installed List.exe ("Лист.exe")
if (-not $ExePath) {
  $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
  $repoRoot = Split-Path -Parent $scriptDir
  $candidates = @(
    (Join-Path $env:LOCALAPPDATA "Programs\list-md\Лист.exe"),
    (Join-Path $env:LOCALAPPDATA "Programs\Лист\Лист.exe"),
    (Join-Path $repoRoot "release\win-unpacked\Лист.exe")
  )
  foreach ($c in $candidates) {
    if (Test-Path -LiteralPath $c) {
      $ExePath = (Resolve-Path -LiteralPath $c).Path
      break
    }
  }
}

if (-not $ExePath -or -not (Test-Path -LiteralPath $ExePath)) {
  Write-Host "Не найден Лист.exe. Сначала установите приложение или выполните: npm run desktop:pack" -ForegroundColor Red
  exit 1
}

$progId = "ListMD.Document"
$extensions = @(".md", ".markdown", ".mdown", ".mkd", ".mdx")
$openCmd = "`"$ExePath`" `"%1`""
$iconRef = "`"$ExePath`",0"

# 1. Per-user ProgID registration (no admin rights required)
$progKey = "HKCU:\Software\Classes\$progId"
New-Item -Path $progKey -Force | Out-Null
Set-ItemProperty -Path $progKey -Name "(default)" -Value "Документ Markdown (Лист)"
Set-ItemProperty -Path $progKey -Name "FriendlyTypeName" -Value "Документ Markdown"

New-Item -Path "$progKey\DefaultIcon" -Force | Out-Null
Set-ItemProperty -Path "$progKey\DefaultIcon" -Name "(default)" -Value $iconRef

New-Item -Path "$progKey\shell\open" -Force | Out-Null
Set-ItemProperty -Path "$progKey\shell\open" -Name "FriendlyAppName" -Value "Лист"

New-Item -Path "$progKey\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path "$progKey\shell\open\command" -Name "(default)" -Value $openCmd

# 2. Per-user Applications registration (shows cleanly in "Open with")
$appKey = "HKCU:\Software\Classes\Applications\Лист.exe"
New-Item -Path "$appKey\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path $appKey -Name "FriendlyAppName" -Value "Лист"
Set-ItemProperty -Path "$appKey\shell\open\command" -Name "(default)" -Value $openCmd
New-Item -Path "$appKey\SupportedTypes" -Force | Out-Null

# 3. RegisteredApplications / Capabilities for Windows 10/11 Default Apps Settings
$capKey = "HKCU:\Software\ListMD\Capabilities"
New-Item -Path "$capKey\FileAssociations" -Force | Out-Null
Set-ItemProperty -Path $capKey -Name "ApplicationName" -Value "Лист"
Set-ItemProperty -Path $capKey -Name "ApplicationDescription" -Value "Редактор и просмотрщик Markdown-документов"

New-Item -Path "HKCU:\Software\RegisteredApplications" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\RegisteredApplications" -Name "ListMD" -Value "Software\ListMD\Capabilities"

$hasExistingUserChoice = $false
foreach ($ext in $extensions) {
  $extKey = "HKCU:\Software\Classes\$ext"
  New-Item -Path "$extKey\OpenWithProgids" -Force | Out-Null
  Set-ItemProperty -Path $extKey -Name "(default)" -Value $progId
  New-ItemProperty -Path "$extKey\OpenWithProgids" -Name $progId -PropertyType String -Value "" -Force | Out-Null
  New-ItemProperty -Path "$appKey\SupportedTypes" -Name $ext -PropertyType String -Value "" -Force | Out-Null
  Set-ItemProperty -Path "$capKey\FileAssociations" -Name $ext -Value $progId

  $ucPath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\$ext\UserChoice"
  if (Test-Path $ucPath) {
    $current = (Get-ItemProperty -Path $ucPath -Name ProgId -ErrorAction SilentlyContinue).ProgId
    if ($current -and $current -ne $progId) {
      $hasExistingUserChoice = $true
    }
  }
}

# Notify Windows Explorer to refresh file icons and associations
$sig = @'
[DllImport("shell32.dll", CharSet = CharSet.Auto, SetLastError = true)]
public static extern void SHChangeNotify(int wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);
'@
try {
  $shell32 = Add-Type -MemberDefinition $sig -Name "Win32ShellNotify" -Namespace "ListMD" -PassThru
  $shell32::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)
} catch {}

Write-Host "Готово! «Лист» зарегистрирован для .md / .markdown / .mdx:" -ForegroundColor Green
Write-Host "  $ExePath"
if ($hasExistingUserChoice) {
  Write-Host ""
  Write-Host "Внимание: Windows 10/11 уже запомнила другое приложение для .md." -ForegroundColor Yellow
  Write-Host "Открою системные настройки «Приложения по умолчанию» — выберите там «Лист» для .md (или ПКМ по любому .md -> Открыть с помощью -> Лист -> Всегда)."
  Start-Process "ms-settings:defaultapps"
}
