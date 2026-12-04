@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Erkun Haber Studio icin Node.js gerekir. Acilan sayfadan LTS surumunu kurun, sonra bu dosyayi yeniden calistirin.
  start https://nodejs.org
  pause
  exit /b
)
echo Telefondan erisim acik. Windows guvenlik duvari sorarsa "Ozel aglar" icin izin verin.
set HOST=0.0.0.0
start "" cmd /c "timeout /t 2 >nul & start http://localhost:4173"
node server\index.js
pause
