@echo off
title MedStore

cd /d "%~dp0"

echo Starting MedStore...
start "MedStore" /MIN node "backend\server.js"

timeout /t 2 /nobreak >nul

start "" "http://localhost:5000"
