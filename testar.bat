@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Instale Node.js 22.13 ou superior.& pause & exit /b 1)
call npm test
pause
