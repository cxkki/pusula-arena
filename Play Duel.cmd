@echo off
setlocal
cd /d "%~dp0"
node launch.mjs
if errorlevel 1 (
  echo Node.js 20+ is required. Check port 4173.
  pause
  exit /b 1
)
start "" "http://127.0.0.1:4173/#duel"
