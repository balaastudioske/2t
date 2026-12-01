@echo off
setlocal enabledelayedexpansion
title 2T Reggae Man — Local Production Server
cd /d "%~dp0"

set "PORT=3000"
set "HOST=127.0.0.1"

:: Read PORT and HOST from .env if present
if exist ".env" (
  for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
    if /i "%%A"=="PORT" set "PORT=%%B"
    if /i "%%A"=="HOST" set "HOST=%%B"
  )
)

echo.
echo ======================================================================
echo   2T REGGAE MAN — Official East Africa Web Platform
echo   Healing Body, Soul, and Journey
echo ======================================================================
echo.

:: Check for Node.js (Recommended full-stack server with REST API & Admin Desk)
where node >nul 2>&1
if %errorlevel%==0 (
  echo [OK] Node.js detected. Starting full-stack production server...
  echo      Website:         http://%HOST%:%PORT%
  echo      Management Desk: http://%HOST%:%PORT%/admin
  echo.
  echo Opening your default browser in 2 seconds...
  start /b cmd /c "timeout /t 2 /nobreak >nul && start http://%HOST%:%PORT%"
  node scripts/local-server.js
  if errorlevel 1 (
    echo.
    echo [ERROR] Server exited unexpectedly. Check if port %PORT% is already in use.
    pause
  )
  goto :eof
)

:: Fallback to Python static server if Node.js is not installed
where python >nul 2>&1
if %errorlevel%==0 (
  echo [WARN] Node.js not found. Falling back to Python static file server...
  echo        Note: Install Node.js 18+ from https://nodejs.org for REST API persistence & Admin Desk.
  echo        Website: http://%HOST%:%PORT%
  echo.
  start /b cmd /c "timeout /t 2 /nobreak >nul && start http://%HOST%:%PORT%"
  python -m http.server %PORT% --bind %HOST% --directory public
  pause
  goto :eof
)

echo [ERROR] Neither Node.js nor Python was found on your PATH.
echo Please install Node.js (https://nodejs.org) and double-click start-server.bat again.
echo.
pause
