@echo off
echo ===============================================
echo   Locaitra - Creating setup files...
echo ===============================================
echo.

:: ---- .env (backend) ----
(
echo MOTHER_COMPANY_ID=000000000000000000000001
echo NODE_ENV=development
echo WEB_URL=http://localhost:5173/
echo SESSION_SECRET=locaitra-dev-secret-key-2024
echo LLM_PROVIDER=gemini
) > .env
echo [OK] .env created

:: ---- client/.env (frontend) ----
(
echo VITE_LOCHERE_ID=000000000000000000000001
echo VITE_GCP_BUCKET=
echo VITE_PROJECTS_FOLDER=projects
) > client\.env
echo [OK] client\.env created

:: ---- config/keys_dev.js ----
if not exist config\keys_dev.js (
    copy config\keys_dev.example.js config\keys_dev.js >nul
    echo [OK] config\keys_dev.js created
) else (
    echo [--] config\keys_dev.js already exists, skipped
)

echo.
echo ===============================================
echo   Done! All setup files are ready.
echo.
echo   Next step: run this command in Command Prompt
echo   inside this folder:
echo.
echo       npm run dev
echo ===============================================
echo.
pause
