@echo off
title Udgoon
rem Start Udgoon.cmd 3000  opens the store on port 3000
if not exist "%~dp0Backend\node_modules" ( pushd "%~dp0Backend" & call npm install & popd )
if not exist "%~dp0Frontend\node_modules" ( pushd "%~dp0Frontend" & call npm install & popd )
cd /d "%~dp0Backend"
call npm run build || ( pause & exit /b 1 )
call npm start -- open %1
pause
