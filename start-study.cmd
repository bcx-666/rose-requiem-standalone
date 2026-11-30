@echo off
setlocal
chcp 65001 >nul
where py >nul 2>nul
if not errorlevel 1 (
  py -3 -X utf8 "%~dp0tools\serve.py" %*
) else (
  python -X utf8 "%~dp0tools\serve.py" %*
)
if errorlevel 1 pause
endlocal
