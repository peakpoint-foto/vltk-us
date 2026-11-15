@echo off
chcp 65001 >nul
title Vo Lam Idle - Offline Server
cd /d "%~dp0"

echo Dang khoi dong Vo Lam Idle Offline...
start "" "http://localhost:3000"
node server-offline.mjs
pause
