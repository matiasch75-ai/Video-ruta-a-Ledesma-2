@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Video ruta Ledesma 3D - render en esta PC
echo.
echo  ===============================================
echo   Video 3D Rio Cuarto - Ledesma  (render local)
echo  ===============================================
echo.

set FALTA=0
where node >nul 2>nul
if errorlevel 1 (
  echo  Falta Node.js. Instalando con winget...
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  set FALTA=1
)
where ffmpeg >nul 2>nul
if errorlevel 1 (
  echo  Falta ffmpeg. Instalando con winget...
  winget install -e --id Gyan.FFmpeg --accept-source-agreements --accept-package-agreements
  set FALTA=1
)
if "%FALTA%"=="1" (
  echo.
  echo  Listo lo que faltaba. CERRA esta ventana y volve a abrir render-pc.bat
  echo  para que Windows reconozca los programas nuevos.
  pause
  exit /b
)

if not exist token.txt (
  set CLIP=
  for /f "usebackq delims=" %%C in (`powershell -NoProfile -Command "(Get-Clipboard) -join ''"`) do set CLIP=%%C
  call set CLIPPK=%%CLIP:~0,3%%
  call :guardarclip
)
if not exist token.txt (
  echo  Pega la clave de Mapbox ^(empieza con pk.^) y apreta Enter:
  set /p TK=
  call echo %%TK%%>token.txt
)
set /p MAPBOX_TOKEN=<token.txt
echo %MAPBOX_TOKEN%| findstr /b "pk." >nul
if errorlevel 1 (
  echo  La clave guardada no empieza con pk. - la borro. Volve a abrir render-pc.bat y pega la clave de Mapbox.
  del token.txt
  pause
  exit /b
)

if not exist node_modules\playwright (
  echo  Preparando el render ^(solo la primera vez^)...
  call npm install --no-save playwright@1.49.1
)

echo.
set FMT=v
if not "%~1"=="" set FMT=%~1
set DUR=60
if not "%~2"=="" set DUR=%~2
set FPS=30
if not "%~3"=="" set FPS=%~3
echo  Formato %FMT% - %DUR% s - %FPS% cuadros por segundo

if exist cuadros_%FMT% rmdir /s /q cuadros_%FMT%
echo.
echo  Renderizando... se abre una ventana del navegador: no la cierres.
node render-pro.mjs --gpu --fmt %FMT% --dur %DUR% --fps %FPS% --frames cuadros_%FMT%
if errorlevel 1 goto error
node render-pro.mjs --encode --fmt %FMT% --fps %FPS% --frames cuadros_%FMT% --out salida
if errorlevel 1 goto error
rmdir /s /q cuadros_%FMT%
echo.
echo  LISTO. El video esta en la carpeta "salida".
start "" "%~dp0salida"
pause
exit /b

:error
echo.
echo  Hubo un error. Saca una captura de esta ventana y mandasela a Claude.
pause
exit /b

:guardarclip
if /i "%CLIPPK%"=="pk." (echo %CLIP%>token.txt& echo  Clave de Mapbox tomada del portapapeles.)
exit /b
