@echo off
rem Puente local de Live Tools: doble clic para abrirlo. Deja la ventana abierta mientras transmites.
rem (Sin tildes en este archivo: la consola de Windows las lee mal en los .bat.)
title Puente local de Live Tools
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto sinnode

if exist "node_modules\tiktok-live-connector\package.json" goto iniciar
echo Instalando lo necesario, solo pasa la primera vez. Espera un momento...
call npm ci --no-audit --no-fund
if errorlevel 1 goto fallo

:iniciar
node puente.mjs
echo.
echo Puente cerrado.
pause
exit /b 0

:sinnode
echo Falta Node.js: instala Node LTS desde https://nodejs.org y abre de nuevo este archivo.
pause
exit /b 1

:fallo
echo No se pudo instalar lo necesario. Revisa internet y vuelve a intentarlo.
pause
exit /b 1
