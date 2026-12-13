@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Barbearia dos Mano - Demonstracao
where node >nul 2>nul || (echo O Node.js nao esta instalado. Instale em https://nodejs.org e tente de novo. & pause & exit /b 1)
if not exist node_modules (
  echo Instalando dependencias, apenas na primeira vez...
  call npm install || (echo Falha ao instalar as dependencias. & pause & exit /b 1)
)
start "" cmd /c "timeout /t 12 >nul & start http://localhost:3000"
call npm run demo:prod
pause
