@echo off
echo Starting Twenty CRM Workspace...
cd /d "%~dp0"
docker compose up -d
echo.
echo Twenty CRM is starting up!
echo Access the web interface at: http://localhost:3000
pause
