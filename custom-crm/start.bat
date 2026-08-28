@echo off
echo ====================================================
echo Starting Twenty-Leads Custom CRM Workspace
echo ====================================================
cd /d "%~dp0"

echo [1/2] Starting Backend API Server on port 4000...
start "Twenty-Leads Backend (Port 4000)" cmd /k "cd backend && npm run dev"

echo [2/2] Starting Frontend Vite Server on port 5173...
start "Twenty-Leads Frontend (Port 5173)" cmd /k "cd frontend && npm run dev"

echo.
echo All services launched!
echo Access the CRM in your browser at: http://localhost:5173
echo API Healthcheck: http://localhost:4000/healthz
echo.
pause
