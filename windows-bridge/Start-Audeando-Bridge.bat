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
echo Web app: http://localhost:8000
echo WebSocket: ws://localhost:8765
echo On iPad, open http://PC-LAN-IP:8000
echo Keep this window open during the MR18 session.
py windows-bridge\bridge.py
goto end
:failed
echo Setup failed. Verify Node.js/npm and Python are installed.
pause
:end
