@echo off
chcp 65001 >nul
title Mộc Thư (Docker) - Nhóm 17
cd /d "%~dp0"
echo ==========================================
echo   MỘC THƯ - chạy bằng Docker (Nhóm 17)
echo ==========================================

where docker >nul 2>nul
if errorlevel 1 (
  echo [LỖI] Chưa cài Docker Desktop.
  pause
  exit /b 1
)
docker info >nul 2>nul
if errorlevel 1 (
  echo [LỖI] Docker Desktop chưa chạy. Hãy mở Docker Desktop, đợi biểu tượng chuyển xanh rồi chạy lại.
  pause
  exit /b 1
)

echo Đang dựng và khởi động container (lần đầu sẽ tải image, mất vài phút)...
docker compose up -d --build
if errorlevel 1 ( pause & exit /b 1 )

echo Đang đợi website sẵn sàng...
:wait
timeout /t 3 /nobreak >nul
powershell -NoProfile -Command "try { (Invoke-WebRequest -UseBasicParsing http://localhost:3000 -TimeoutSec 3) | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 goto wait

echo.
echo Website đang chạy: http://localhost:3000
echo Tắt web: docker compose down   (hoặc bấm Stop trong Docker Desktop)
start "" http://localhost:3000
pause
