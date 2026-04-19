@echo off
echo ==============================================
echo   Predictive LoRa Telemetry Tracker
echo ==============================================
echo.

IF NOT EXIST "node_modules" (
    echo [INFO] First time setup: Installing dependencies...
    call npm install
)

echo [INFO] Starting the development server...
echo [INFO] Your browser will open automatically at http://localhost:5173
echo.

:: Open the browser
start http://localhost:5173

:: Start the application
call npm run dev

pause
