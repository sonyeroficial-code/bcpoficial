@echo off
title BCP V3 - Servidor local
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo No se encontro Node.js en esta PC.
  echo Instala Node.js desde https://nodejs.org y vuelve a abrir este archivo.
  echo.
  pause
  exit /b 1
)

start "" http://127.0.0.1:8080/user
node servidor.js
pause
