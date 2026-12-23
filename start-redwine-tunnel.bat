@echo off
setlocal
where cloudflared >nul 2>nul || (echo ERROR: cloudflared is not on PATH. Install it or add its folder to PATH. & exit /b 1)
echo Starting temporary Cloudflare Quick Tunnel to the local Express server.
echo Copy the HTTPS trycloudflare.com hostname from the output into Vercel VITE_API_URL.
echo This hostname may change after a restart. MongoDB is NOT exposed by this tunnel.
cloudflared tunnel --url http://127.0.0.1:5000
if errorlevel 1 echo Cloudflare Tunnel exited with an error. Check network connectivity and cloudflared.
exit /b %errorlevel%
