@echo off
echo ========================================
echo   C.H.E.C.K. - Starting All Services
echo ========================================
echo.

echo [1/3] Starting NestJS Backend...
start "NEXUS Backend" cmd /k "cd /d d:\ccp-phase-1\backend-js && npm run start:dev"

echo Waiting for backend to initialize...
timeout /t 10 /nobreak

echo [2/3] Starting React Frontend...
start "NEXUS Frontend" cmd /k "cd /d d:\ccp-phase-1\frontend && npm run dev"

echo [3/3] Starting Telegram Worker...
timeout /t 5 /nobreak
start "NEXUS Telegram" cmd /k "cd /d d:\ccp-phase-1 && python workers\telegram_worker.py"

echo.
echo ========================================
echo   All services started!
echo ========================================
echo.
echo   Backend:  http://localhost:8000
echo   Frontend: http://localhost:5173
echo.
echo   Press any key to exit this window...
pause > nul
