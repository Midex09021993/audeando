@echo off
setlocal
cd /d "%~dp0.."
echo ==========================================
echo        AUDEANDO WINDOWS LINK
echo ==========================================
if not exist node_modules (
  echo Installing AUDEANDO dependencies...
  call npm install
  if errorlevel 1 goto failed
)
echo Building AUDEANDO...
call npm run build
if errorlevel 1 goto failed
echo Installing bridge dependency...
py -m pip install -r windows-bridge\requirements.txt
if errorlevel 1 goto failed
echo.
set "AUDEANDO_ALLOWED_ORIGINS=http://localhost:8000;http://127.0.0.1:8000;http://localhost:5173;http://127.0.0.1:5173"
set /p "PUBLIC_ORIGIN=Public AUDEANDO website origin (e.g. https://audeando.example), or Enter for local only: "
if defined PUBLIC_ORIGIN set "AUDEANDO_ALLOWED_ORIGINS=%AUDEANDO_ALLOWED_ORIGINS%;%PUBLIC_ORIGIN%"
echo.
echo Web app: http://localhost:8000
echo WebSocket bridge: ws://127.0.0.1:8765 (local PC only)
echo Public web origin allowed: %PUBLIC_ORIGIN%
echo Keep this window open while using the mixer.
start "" "http://localhost:8000/browse"
py windows-bridge\bridge.py
goto end
:failed
echo Setup failed. Verify Node.js/npm and Python are installed.
pause
:end
