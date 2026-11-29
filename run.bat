@echo off
setlocal
title Otto - World Chronicle ^& Timeline Studio
cd /d "%~dp0"

echo ============================================================
echo   Otto - World Chronicle ^& D^&D Timeline Studio
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js was not found on your PATH.
    echo Please install Node.js from https://nodejs.org/ and try again.
    echo.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo First run detected - installing dependencies...
    call npm install
    if errorlevel 1 (
        echo.
        echo [ERROR] Failed to install dependencies.
        pause
        exit /b 1
    )
    echo.
)

echo Starting local server and opening in your default browser...
echo Press Q then Enter ^(or close this window^) to stop the server.
echo.

call npm run dev -- --open
if errorlevel 1 (
    echo.
    echo [ERROR] Dev server exited with an error.
    pause
    exit /b 1
)
