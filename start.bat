@echo off
echo ========================================================
echo        Starting SmartCivic Smart City Platform
echo ========================================================

:: 1. Start AI Service
start "SmartCivic AI Service" cmd /k "cd /d %~dp0ai-service && node server.js"

:: 2. Start Backend API & MQTT Broker
start "SmartCivic Backend API" cmd /k "cd /d %~dp0backend && node src/server.js"

:: 3. Start IoT Sensor Simulator
start "SmartCivic Sensor Simulator" cmd /k "cd /d %~dp0sensor-simulator && node src/simulator.js"

:: 4. Start Frontend
start "SmartCivic Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo All SmartCivic services have been launched in separate windows!
echo Access the application at: http://localhost:5173
echo ========================================================
pause
