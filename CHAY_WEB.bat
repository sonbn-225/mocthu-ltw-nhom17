@echo off
chcp 65001 >nul
title Mộc Thư - Nhóm 17
cd /d "%~dp0"
echo ==========================================
echo   MỘC THƯ - Website review sách (Nhóm 17)
echo ==========================================

where node >nul 2>nul
if errorlevel 1 (
  echo [LỖI] Chưa cài Node.js. Tải tại https://nodejs.org rồi chạy lại file này.
  pause
  exit /b 1
)

rem --- Bật MySQL của XAMPP nếu chưa chạy ---
netstat -an | find ":3306" | find "LISTENING" >nul
if errorlevel 1 (
  if exist "C:\xampp\mysql\bin\mysqld.exe" (
    echo Đang bật MySQL của XAMPP...
    start "MySQL (XAMPP)" /min "C:\xampp\mysql\bin\mysqld.exe" --defaults-file="C:\xampp\mysql\bin\my.ini" --standalone
    timeout /t 6 /nobreak >nul
  ) else (
    echo [LỖI] MySQL chưa chạy. Hãy mở XAMPP/Laragon và bấm Start MySQL rồi chạy lại.
    pause
    exit /b 1
  )
)

if not exist ".env" copy ".env.example" ".env" >nul

if not exist "node_modules" (
  echo Đang cài thư viện ^(npm install^)...
  call npm install
  if errorlevel 1 ( pause & exit /b 1 )
)

call npm run db:init -- --if-missing
if errorlevel 1 ( pause & exit /b 1 )

echo.
echo Website: http://localhost:3000   (đóng cửa sổ này để tắt web)
start "" http://localhost:3000
call npm start
pause
