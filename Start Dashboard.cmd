@echo off
setlocal
pushd "%~dp0" || exit /b 1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start.ps1" -SourcePath .
set "launcherExitCode=%errorlevel%"
popd
if not "%launcherExitCode%"=="0" pause
exit /b %launcherExitCode%
