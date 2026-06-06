@echo off
where node 2>nul
if %errorlevel%==0 (
    node --version
    npm --version
) else (
    echo Node.js not found
)
