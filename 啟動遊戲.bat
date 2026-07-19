@echo off
cd /d "%~dp0"
echo 正在啟動遊戲伺服器...
start "" http://localhost:8000
python -m http.server 8000
if errorlevel 1 (
    echo 找不到 python，改用 python3 嘗試...
    python3 -m http.server 8000
)
pause
