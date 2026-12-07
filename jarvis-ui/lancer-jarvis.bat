@echo off
REM Lance Jarvis (serveur + interface) sur Windows. Double-clique sur ce fichier.
setlocal
cd /d "%~dp0"

if defined OPENJARVIS_HOME (set "OJ_HOME=%OPENJARVIS_HOME%") else (set "OJ_HOME=%LOCALAPPDATA%\OpenJarvis")
set "VENV=%OJ_HOME%\src\.venv"
set "JARVIS=%VENV%\Scripts\jarvis.exe"
set "PY=%VENV%\Scripts\python.exe"

if not exist "%JARVIS%" (
  echo Jarvis n'est pas installe. Lance d'abord dans PowerShell :
  echo   irm https://open-jarvis.github.io/OpenJarvis/install.ps1 ^| iex
  pause
  exit /b 1
)

REM Serveur Jarvis : on le demarre s'il ne repond pas deja
curl -s -m 2 http://localhost:8000/v1/info >nul 2>&1
if errorlevel 1 (
  echo Demarrage du serveur Jarvis...
  start "Jarvis serveur" /min "%JARVIS%" serve --port 8000
  timeout /t 15 /nobreak >nul
)

echo Interface : http://localhost:5173/   (ferme cette fenetre pour arreter)
start "" http://localhost:5173/
"%PY%" -m http.server 5173 --bind 127.0.0.1
