@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Instale Node.js 22.13 ou superior.& pause & exit /b 1)
if not exist .env copy .env.example .env >nul
if not exist node_modules call npm install
if errorlevel 1 (pause & exit /b 1)
call npm start
pause
