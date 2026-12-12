@echo off
setlocal
cd /d "%~dp0" || exit /b 1
title Lunaris Licita - Homologacao H1
where.exe node.exe >nul 2>&1
if errorlevel 1 (
 echo Instale o Node.js 24 LTS com npm antes de abrir o painel.
 pause
 exit /b 1
)
if /i "%~1"=="teste-local" (
 node.exe iniciar.mjs local
 if errorlevel 1 exit /b 1
 node.exe painel.mjs --testar-painel
 if errorlevel 1 exit /b 1
 exit /b 0
)
node.exe painel.mjs
if errorlevel 1 (
 echo Falha ao abrir o painel. Nao repita a ativacao sem conferir o resultado.
 pause
 exit /b 1
)
