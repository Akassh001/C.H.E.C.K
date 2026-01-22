@echo off
title Image Model Training
echo ===========================================
echo   Starting Image Model Training
echo ===========================================
cd /d "%~dp0"

IF EXIST ".venv\Scripts\python.exe" GOTO UseVenv
GOTO UseGlobal

:UseVenv
echo Using Virtual Environment Python...
".venv\Scripts\python.exe" -u train_image_model_local.py
GOTO End

:UseGlobal
echo Virtual environment not found (.venv). Trying global 'python'...
python -u train_image_model_local.py
GOTO End

:End
echo.
echo ===========================================
echo   Process Completed.
echo ===========================================
pause
