@echo off
cd /d "%~dp0"
if not exist out mkdir out
javac -d out src\com\driving\scoring\*.java
if %errorlevel% neq 0 (
    echo [ERROR] Java compilation failed. Ensure JDK 11+ is installed and in PATH.
    exit /b 1
)
echo [OK] Compiled Java ScoringEngine to java\out
java -cp out com.driving.scoring.ScoringCLI --test
