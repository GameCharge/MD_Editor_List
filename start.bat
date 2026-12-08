@echo off
chcp 65001 >nul
cd /d "%~dp0"
if exist "release\win-unpacked\Лист.exe" (
  start "" "release\win-unpacked\Лист.exe" %*
  exit /b 0
)
if not exist "node_modules" (
  echo Установка зависимостей...
  call npm install
)
if exist "node_modules\.bin\electron.cmd" (
  if not exist "dist\index.html" call npm run build
  start "" "node_modules\.bin\electron.cmd" . %*
) else (
  start "" http://localhost:5173
  call npm run dev
)
