@echo off
setlocal
cd /d "%~dp0server"
if errorlevel 1 (
  echo ERROR: Could not open the server directory.
  exit /b 1
)
where node >nul 2>nul || (echo ERROR: Node.js is not on PATH. & exit /b 1)
where npm >nul 2>nul || (echo ERROR: npm is not on PATH. & exit /b 1)
echo Starting RÉDWÍNE API and Socket.IO. Keep this window open.
npm run start
if errorlevel 1 echo RÉDWÍNE backend exited with an error. Check server logs and .env.
exit /b %errorlevel%
