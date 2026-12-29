@echo off
cd /d "%~dp0"
if not exist out (
    call compile.bat
    if %errorlevel% neq 0 exit /b 1
)
java -cp out com.driving.scoring.ScoringServer 8081
