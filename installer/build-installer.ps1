$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $scriptDir
$pkg = Get-Content (Join-Path $root "package.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$version = $pkg.version

$payloadPath = Join-Path $root "release\List-Setup-$version.exe"
$unpackedDir = Join-Path $root "release\win-unpacked"
$stubPath = Join-Path $root "release\List-Installer-stub.exe"
$outPath = Join-Path $root "release\List-Installer-$version.exe"

if (-not (Test-Path -LiteralPath $payloadPath)) {
  throw "Не найден $payloadPath. Сначала выполните: npm run desktop:dist"
}

$fw = Join-Path $env:WINDIR "Microsoft.NET\Framework64\v4.0.30319"
$csc = Join-Path $fw "csc.exe"
$wpf = Join-Path $fw "WPF"
if (-not (Test-Path -LiteralPath $csc)) {
  throw "Не найден компилятор .NET Framework: $csc"
}

Write-Host "1/3 Компиляция кастомного WPF-установщика..." -ForegroundColor Cyan
$argsList = @(
  "/nologo",
  "/utf8output",
  "/optimize+",
  "/target:winexe",
  "/platform:x64",
  "/out:$stubPath",
  "/win32icon:$(Join-Path $root 'build\icon.ico')",
  "/win32manifest:$(Join-Path $scriptDir 'app.manifest')",
  "/resource:$(Join-Path $scriptDir 'MainWindow.xaml'),MainWindow.xaml",
  "/resource:$(Join-Path $root 'build\icon.ico'),icon.ico",
  "/r:$wpf\PresentationFramework.dll",
  "/r:$wpf\PresentationCore.dll",
  "/r:$wpf\WindowsBase.dll",
  "/r:$fw\System.Xaml.dll",
  "/r:$fw\System.Windows.Forms.dll",
  (Join-Path $scriptDir "SetupEngine.cs"),
  (Join-Path $scriptDir "AppEntry.cs")
)

& $csc @argsList
if ($LASTEXITCODE -ne 0) {
  throw "Ошибка компиляции csc.exe (код $LASTEXITCODE)"
}

Write-Host "2/3 Подсчёт SHA-256 и размера распакованного приложения..." -ForegroundColor Cyan
$payloadBytesLen = (Get-Item -LiteralPath $payloadPath).Length
$unpackedLen = 0L
if (Test-Path -LiteralPath $unpackedDir) {
  $sum = (Get-ChildItem -LiteralPath $unpackedDir -Recurse -File | Measure-Object -Property Length -Sum).Sum
  if ($sum) { $unpackedLen = [int64]$sum }
}
if ($unpackedLen -le 0) { $unpackedLen = 290L * 1024 * 1024 }

$sha = [System.Security.Cryptography.SHA256]::Create()
$pStream = [System.IO.File]::OpenRead($payloadPath)
try {
  $hashBytes = $sha.ComputeHash($pStream)
} finally {
  $pStream.Dispose()
  $sha.Dispose()
}

Write-Host "3/3 Сборка автономного $outPath..." -ForegroundColor Cyan
if (Test-Path -LiteralPath $outPath) { Remove-Item -LiteralPath $outPath -Force }

$buf = New-Object byte[] (256 * 1024)
$outStream = [System.IO.File]::Create($outPath)
try {
  $sIn = [System.IO.File]::OpenRead($stubPath)
  try {
    while (($n = $sIn.Read($buf, 0, $buf.Length)) -gt 0) { $outStream.Write($buf, 0, $n) }
  } finally { $sIn.Dispose() }

  $pIn = [System.IO.File]::OpenRead($payloadPath)
  try {
    while (($n = $pIn.Read($buf, 0, $buf.Length)) -gt 0) { $outStream.Write($buf, 0, $n) }
  } finally { $pIn.Dispose() }

  # Write 56-byte footer: [8B payloadLen][8B unpackedLen][32B sha256][8B "LISTMD1!"]
  $outStream.Write([System.BitConverter]::GetBytes([int64]$payloadBytesLen), 0, 8)
  $outStream.Write([System.BitConverter]::GetBytes([int64]$unpackedLen), 0, 8)
  $outStream.Write($hashBytes, 0, 32)
  $magic = [System.Text.Encoding]::ASCII.GetBytes("LISTMD1!")
  $outStream.Write($magic, 0, 8)
} finally {
  $outStream.Dispose()
}

Remove-Item -LiteralPath $stubPath -Force -ErrorAction SilentlyContinue

$finalMb = [math]::Round((Get-Item -LiteralPath $outPath).Length / 1MB, 2)
$unpackedMb = [math]::Round($unpackedLen / 1MB, 1)
Write-Host "Готово! $outPath ($finalMb МБ, распакует ~$unpackedMb МБ)" -ForegroundColor Green
