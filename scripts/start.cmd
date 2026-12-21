@echo off
cd /d "D:\1.WorkSpace\Software Projects\india-tax-advisor"
echo Starting India Tax Advisor (Backend API on :4000, Frontend UI on :5173)...
start "Tax Advisor Backend" cmd /k npm.cmd --workspace=backend run dev
start "Tax Advisor Frontend" cmd /k npm.cmd --workspace=frontend run dev
timeout /t 3 /nobreak >nul
start http://localhost:5173
