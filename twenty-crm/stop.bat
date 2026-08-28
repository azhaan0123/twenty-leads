@echo off
echo Stopping Twenty CRM Workspace...
cd /d "%~dp0"
docker compose down
echo Twenty CRM stopped.
pause
