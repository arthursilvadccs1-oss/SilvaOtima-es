@echo off
cd /d "%~dp0"
if not exist logs mkdir logs
"C:\node\node.exe" src\index.js >> logs\bot.out.log 2>> logs\bot.err.log
