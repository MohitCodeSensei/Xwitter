@echo off
setlocal EnableExtensions

cd /d "%~dp0"
title DataStructureX Server

set "PORT=3000"
set "URL=http://localhost:%PORT%"
set "MODE=%~1"

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js was not found in PATH.
    echo Please install Node.js from https://nodejs.org/ and try again.
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm was not found in PATH.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo Installing dependencies...
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
)

if not exist "src\generated\prisma" (
    echo Generating Prisma client...
    call npx prisma generate
    if errorlevel 1 (
        echo [ERROR] Prisma client generation failed.
        pause
        exit /b 1
    )
)

if not exist "prisma\dev.db" (
    echo Initializing SQLite database...
    call npx prisma db push
    if errorlevel 1 (
        echo [ERROR] Database initialization failed.
        pause
        exit /b 1
    )
)

netstat -ano | findstr /R /C:":%PORT% .*LISTENING" >nul 2>&1
if not errorlevel 1 (
    echo Server is already running on %URL%.
    echo Opening %URL% in your browser...
    start "" "%URL%"
    pause
    exit /b 0
)

if /I "%MODE%"=="dev" (
    if exist ".next\BUILD_ID" (
        echo Cleaning production build cache before starting dev server...
        rmdir /s /q ".next"
    )
    echo ==================================================
    echo   DataStructureX Development Server
    echo   URL: %URL%
    echo ==================================================
    echo Your browser will open automatically once ready.
    echo Press Ctrl+C in this window to stop the server.
    echo.
    start "" /b powershell -NoProfile -ExecutionPolicy Bypass -Command "$url='%URL%'; for ($i=0; $i -lt 60; $i++) { Start-Sleep -Milliseconds 500; try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', %PORT%); $c.Close(); Start-Process $url; break } catch {} }"
    call npm run dev
    if errorlevel 1 (
        echo.
        echo [ERROR] Server stopped unexpectedly.
        pause
        exit /b 1
    )
    endlocal
    exit /b 0
)

if /I "%MODE%"=="rebuild" (
    if exist ".next" rmdir /s /q ".next"
)

if not exist ".next\BUILD_ID" (
    echo Building DataStructureX production bundle...
    call npm run build
    if errorlevel 1 (
        echo [ERROR] Build failed.
        pause
        exit /b 1
    )
)

echo ==================================================
echo   DataStructureX Production Server
echo   URL: %URL%
echo ==================================================
echo Your browser will open automatically once ready.
echo Press Ctrl+C in this window to stop the server.
echo.

start "" /b powershell -NoProfile -ExecutionPolicy Bypass -Command "$url='%URL%'; for ($i=0; $i -lt 60; $i++) { Start-Sleep -Milliseconds 500; try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', %PORT%); $c.Close(); Start-Process $url; break } catch {} }"

call npm run start
if errorlevel 1 (
    echo.
    echo [ERROR] Server stopped unexpectedly.
    pause
    exit /b 1
)

endlocal
