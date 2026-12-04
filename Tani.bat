@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. https://nodejs.org adresinden LTS surumunu kurun.
  pause
  exit /b
)
node tani.js
echo.
echo Bitti. Sonuc tani-sonuc.txt dosyasina yazildi.
pause
