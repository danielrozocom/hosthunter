@echo off
chcp 65001 >nul
setlocal
title HostHunter - Actualizar desde GitHub
cd /d "%~dp0"

echo == HostHunter: actualizar ==
echo.

where git >nul 2>nul
if errorlevel 1 (
  echo [X] Git no está instalado o no está en el PATH.
  echo     Descárgalo en https://git-scm.com/download/win
  echo.
  pause
  exit /b 1
)

if not exist ".git" (
  echo [X] Esta carpeta no es un clon de Git del proyecto.
  echo     Descarga el proyecto con: git clone https://github.com/danielrozocom/hosthunter.git
  echo.
  pause
  exit /b 1
)

git pull --ff-only
if errorlevel 1 (
  echo.
  echo [X] No se pudo actualizar automáticamente.
  echo     Puede haber cambios locales sin confirmar. Revisa con: git status
  echo.
  pause
  exit /b 1
)

echo.
echo == Abriendo la página de extensiones ==
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"

if exist "%CHROME%" (
  start "" "%CHROME%" "chrome://extensions"
) else (
  start "" "chrome://extensions"
)

echo.
echo Pulsa el botón de recargar (flecha circular) en la tarjeta de HostHunter.
echo También puedes abrir el panel y usar "Recargar extensión".
echo.
pause
