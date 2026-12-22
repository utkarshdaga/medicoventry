@echo off
setlocal
cd /d "%~dp0"

echo =========================================
echo   Building MedStore Installer
echo =========================================
echo.

:: Step 1: Build frontend
echo [1/5] Building frontend...
cd frontend
call npm run build
if errorlevel 1 (
    echo.
    echo ERROR: Frontend build failed. Fix errors above and retry.
    pause
    exit /b 1
)
cd ..
echo     Done.
echo.

:: Step 2: Sync backend source files (skip db, backups, node_modules)
echo [2/5] Syncing backend source files...
robocopy backend dist-win\backend /E /XD backups node_modules /XF *.db *.db-shm *.db-wal /NFL /NDL /NJH /NJS /NS /NC
echo     Done.
echo.

:: Step 3: Install/update backend dependencies in dist-win (production only)
if not exist "dist-win\backend\node_modules" (
    echo [3/5] Installing backend dependencies (first time - this may take a minute)...
    cd dist-win\backend
    call npm install --omit=dev
    cd ..\..
) else (
    echo [3/5] Backend dependencies already present. Skipping install.
)
echo     Done.
echo.

:: Step 4: Sync built frontend
echo [4/5] Syncing frontend build...
robocopy frontend\dist dist-win\frontend\dist /MIR /NFL /NDL /NJH /NJS /NS /NC
echo     Done.
echo.

:: Copy launcher to dist-win root
copy /Y launcher.vbs dist-win\launcher.vbs > nul

:: Copy node.exe if not present
if not exist "dist-win\node.exe" (
    echo Copying node.exe...
    copy /Y "C:\Program Files\nodejs\node.exe" "dist-win\node.exe" > nul
)

:: Step 5: Build installer with Inno Setup
echo [5/5] Building installer...
set ISCC="C:\Program Files (x86)\Inno Setup 6\ISCC.exe"
if not exist %ISCC% (
    echo.
    echo ERROR: Inno Setup 6 not found.
    echo Please install it from: https://jrsoftware.org/isinfo.php
    echo Then run this script again.
    pause
    exit /b 1
)
%ISCC% installer.iss
if errorlevel 1 (
    echo.
    echo ERROR: Installer build failed.
    pause
    exit /b 1
)

echo.
echo =========================================
echo   SUCCESS: MedStore-Setup.exe is ready!
echo =========================================
echo.
pause
