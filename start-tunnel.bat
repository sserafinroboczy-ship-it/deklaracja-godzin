@echo off
echo ========================================
echo  Uruchamianie tunelu Cloudflare
echo ========================================
echo.
echo Jesli nie masz zainstalowanego cloudflared, uruchom:
echo   winget install cloudflare.cloudflared
echo.
echo Po uruchomieniu skopiuj URL (np. https://xxx.trycloudflare.com)
echo i wklej go w Ustawieniach panelu admina.
echo.
echo ========================================
cloudflared tunnel --url http://localhost:3000
pause
