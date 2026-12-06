@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================
echo   SmartHire AI - Start Local Staging Server (127.0.0.1:3000)
echo ============================================================
echo.

if not exist "node_modules" (
    echo [ERROR] Dependencies are not installed yet.
    echo Please run INSTALL_WINDOWS.cmd first.
    echo.
    pause
    exit /b 1
)

if not exist ".env.local" (
    echo [ERROR] .env.local is missing.
    echo Run INSTALL_WINDOWS.cmd or copy .env.example to .env.local and configure it first.
    echo.
    pause
    exit /b 1
)

findstr /C:"REPLACE_WITH_URL_ENCODED_PASSWORD" ".env.local" >nul 2>&1
if not errorlevel 1 (
    echo [WARNING] .env.local still contains the placeholder DATABASE_URL password!
    echo           The app will start, and /health will show database config status,
    echo           but sign-in and live reads require your real authorized DATABASE_URL.
    echo.
)

if not exist "prod-ca-2021.crt" (
    echo [WARNING] prod-ca-2021.crt was not found in "%~dp0".
    echo           If PG_CA_FILE points to ./prod-ca-2021.crt, PostgreSQL TLS verification will fail.
    echo.
)

netstat -ano | findstr ":3000 " | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
    echo [ERROR] Port 3000 is already in use on this machine!
    echo Stop any running Test Console or Next.js server ^(press Ctrl+C in its window^) and retry.
    echo Tip: Run "netstat -ano | findstr :3000" in PowerShell to identify the PID.
    echo.
    pause
    exit /b 1
)

echo [INFO] Starting SmartHire AI development server...
echo [INFO] Open your browser to: http://localhost:3000  (or http://127.0.0.1:3000)
echo [INFO] System Health Check:  http://localhost:3000/health
echo [INFO] Press Ctrl+C in this window to stop the server.
echo.

call npm.cmd run dev
if errorlevel 1 (
    echo.
    echo [ERROR] The development server exited with an error. Review messages above.
    echo.
    pause
    exit /b 1
)

pause
exit /b 0
