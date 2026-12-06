@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================
echo   SmartHire AI - Windows Local Installation (Staging)
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js 22 LTS from https://nodejs.org/ and reopen this script.
    echo.
    pause
    exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo [OK] Found Node.js !NODE_VER!

node -e "const [maj,min]=process.versions.node.split('.').map(Number); if (maj < 20 || (maj === 20 && min < 18)) { console.error('[ERROR] Node.js >= 20.18.0 is required. Recommended: Node 22 LTS.'); process.exit(1); }"
if errorlevel 1 (
    echo.
    pause
    exit /b 1
)

where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm.cmd was not found in PATH.
    echo.
    pause
    exit /b 1
)

if not exist "package-lock.json" (
    echo [ERROR] package-lock.json is missing. Extract the complete ZIP or clone the full repository.
    echo.
    pause
    exit /b 1
)

echo.
echo [STEP 1/3] Installing exact dependencies via npm.cmd ci...
call npm.cmd ci
if errorlevel 1 (
    echo.
    echo [ERROR] npm.cmd ci failed. Check internet connection or run "npm.cmd ci" manually in PowerShell.
    echo.
    pause
    exit /b 1
)

echo.
echo [STEP 2/3] Checking local environment configuration (.env.local)...
if exist ".env.local" (
    echo [OK] Existing .env.local detected and preserved (not overwritten).
) else (
    if exist ".env.example" (
        copy ".env.example" ".env.local" >nul
        echo [CREATED] .env.local created from .env.example.
        echo           IMPORTANT: Open .env.local and fill in your authorized values:
        echo           - DATABASE_URL ^(URL-encoded password for n8n_worker^)
        echo           - N8N_WEBHOOK_BASE ^(ending with /webhook^)
        echo           - N8N_INTERNAL_HEADER_NAME / N8N_INTERNAL_KEY
        echo           - N8N_PORTAL_HEADER_NAME / N8N_PORTAL_KEY
    ) else (
        echo [WARNING] .env.example not found. Create .env.local manually.
    )
)

echo.
echo [STEP 3/3] Checking Supabase TLS CA certificate...
if exist "prod-ca-2021.crt" (
    echo [OK] Found prod-ca-2021.crt in application folder.
) else (
    echo [ACTION REQUIRED] prod-ca-2021.crt is not yet in this folder.
    echo Download the official Supabase SSL Root Certificate from:
    echo   Supabase Dashboard ^> Project Settings ^> Database ^> SSL Configuration
    echo and save it as: "%~dp0prod-ca-2021.crt"
    echo Do NOT disable TLS verification.
)

echo.
echo ============================================================
echo   Installation complete! (No database changes were executed)
echo   Next step:
echo     1. Edit .env.local with your authorized staging values.
echo     2. Place prod-ca-2021.crt next to package.json.
echo     3. Run START_WINDOWS.cmd
echo ============================================================
echo.
pause
exit /b 0
