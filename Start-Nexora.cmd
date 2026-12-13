@echo off
cd /d "%~dp0"
set NEXT_TELEMETRY_DISABLED=1
if not exist ".next\BUILD_ID" (
  echo Build Nexora first. See README.md
  pause
  exit /b 1
)
echo Nexora - http://127.0.0.1:3730/
node node_modules\next\dist\bin\next start -H 127.0.0.1 -p 3730
if errorlevel 1 pause
