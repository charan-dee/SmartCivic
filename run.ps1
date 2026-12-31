# SmartCivic Startup Script for PowerShell
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "       Starting SmartCivic Smart City Platform" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan

$root = $PSScriptRoot

# 1. AI Service
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\ai-service'; node server.js"
Write-Host "✔ AI Service started on http://localhost:8000" -ForegroundColor Green

# 2. Backend & MQTT
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; node src/server.js"
Write-Host "✔ Backend API started on http://localhost:5000 (MQTT on 1883)" -ForegroundColor Green

# 3. Sensor Simulator
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\sensor-simulator'; node src/simulator.js"
Write-Host "✔ IoT Sensor Simulator started (publishing live telemetry)" -ForegroundColor Green

# 4. Frontend
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"
Write-Host "✔ Frontend dev server started on http://localhost:5173" -ForegroundColor Green

Write-Host "`nAll services are up! Opening http://localhost:5173 ..." -ForegroundColor Yellow
Start-Process "http://localhost:5173"
