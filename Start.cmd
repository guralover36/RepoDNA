@echo off
cd /d "%~dp0"
python -c "import sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
if not errorlevel 1 (
 python launch.py
) else (
 where node >nul 2>&1
 if errorlevel 1 (
  echo Install Python 3.10+ or Node.js 22+ on PATH.
 ) else (
  node serve.mjs --open
 )
)
pause
