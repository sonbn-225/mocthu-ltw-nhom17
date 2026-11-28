@echo off
chcp 65001 >nul
title Mộc Thư (Docker) - Nạp lại dữ liệu mẫu
cd /d "%~dp0"
echo Thao tác này XÓA toàn bộ dữ liệu trong Docker và nạp lại dữ liệu mẫu.
choice /m "Tiếp tục"
if errorlevel 2 exit /b 0
docker compose down -v
call "%~dp0CHAY_DOCKER.bat"
