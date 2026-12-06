@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================
echo   SmartHire AI - Verify Lint, Typecheck, Tests & Build
echo ============================================================
echo.

if not exist "node_modules" (
    echo [ERROR] node_modules not found. Run INSTALL_WINDOWS.cmd first.
    echo.
    pause
    exit /b 1
)

echo [1/4] Running ESLint (npm.cmd run lint)...
call npm.cmd run lint
if errorlevel 1 (
    echo [FAILED] ESLint failed.
    echo.
    pause
    exit /b 1
)

echo.
echo [2/4] Running TypeScript check (npm.cmd run typecheck)...
call npm.cmd run typecheck
if errorlevel 1 (
    echo [FAILED] TypeScript typecheck failed.
    echo.
    pause
    exit /b 1
)

echo.
echo [3/4] Running unit tests (npm.cmd test)...
call npm.cmd test
if errorlevel 1 (
    echo [FAILED] Unit tests failed.
    echo.
    pause
    exit /b 1
)

echo.
echo [4/4] Running Next.js production build (npm.cmd run build)...
call npm.cmd run build
if errorlevel 1 (
    echo [FAILED] Next.js production build failed.
    echo.
    pause
    exit /b 1
)

echo.
echo ============================================================
echo   ALL CHECKS PASSED (Lint + Typecheck + Tests + Build)
echo ============================================================
echo.
pause
exit /b 0
