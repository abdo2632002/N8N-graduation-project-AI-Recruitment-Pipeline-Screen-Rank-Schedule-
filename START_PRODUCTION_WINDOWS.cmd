@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================
echo   SmartHire AI - Local Production-Mode Server (127.0.0.1:3000)
echo   NOTE: For local machine testing only (not external hosting)
echo ============================================================
echo.

if not exist "node_modules" (
    echo [ERROR] node_modules not found. Run INSTALL_WINDOWS.cmd first.
    echo.
    pause
    exit /b 1
)

if not exist ".next\BUILD_ID" (
    echo [ERROR] No production build found in .next\.
    echo Please run BUILD_WINDOWS.cmd first.
    echo.
    pause
    exit /b 1
)

netstat -ano | findstr ":3000 " | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
    echo [ERROR] Port 3000 is already in use. Stop the existing server first.
    echo.
    pause
    exit /b 1
)

echo [INFO] Starting local production-mode server at http://127.0.0.1:3000
echo [INFO] Press Ctrl+C to stop.
echo.

call npm.cmd run start
if errorlevel 1 (
    echo.
    echo [ERROR] Production server exited with an error.
    echo.
    pause
    exit /b 1
)

pause
exit /b 0
