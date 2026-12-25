@echo off
setlocal
cd /d "%~dp0"

set "CMD=%~1"
set "ARGS="
for /f "tokens=1,*" %%a in ("%*") do set "ARGS=%%b"

if "%CMD%"=="" goto help
for %%c in (up start stop down restart status logs open test check format build prod add admin accounts sample shell help) do if /i "%CMD%"=="%%c" goto docker_check
echo Unknown command: %CMD%
echo.
call :show_help
exit /b 1

:docker_check
if /i "%CMD%"=="help" goto help
if /i "%CMD%"=="open" goto open
docker info >nul 2>&1
if errorlevel 1 (
  echo Docker is not running. Open Docker Desktop, wait until it is ready, then try again.
  exit /b 1
)
goto %CMD%

:up
echo Site: http://localhost:3000   Backend: http://localhost:9000   Emails: http://localhost:8025   Press Ctrl+C to stop.
docker compose up --build
exit /b %errorlevel%

:start
docker compose up --build --detach --wait
if errorlevel 1 exit /b 1
echo Running in the background. Site: http://localhost:3000   Backend: http://localhost:9000   Emails: http://localhost:8025
exit /b 0

:stop
docker compose --profile "*" stop
exit /b %errorlevel%

:down
docker compose --profile "*" down --remove-orphans
exit /b %errorlevel%

:restart
docker compose --profile "*" down --remove-orphans
if errorlevel 1 exit /b 1
goto start

:status
docker compose --profile "*" ps --all
exit /b %errorlevel%

:logs
docker compose logs --follow --tail 100 %ARGS%
exit /b %errorlevel%

:open
start "" http://localhost:3000
exit /b 0

:test
docker compose run --rm --build backend-test
if errorlevel 1 exit /b 1
docker compose build browser-test-web browser-test-backend
if errorlevel 1 exit /b 1
docker compose run --rm --build test npm test -- %ARGS%
set "RESULT=%errorlevel%"
docker compose --profile test rm --stop --force browser-test-web browser-test-backend >nul 2>&1
exit /b %RESULT%

:check
docker compose run --rm --build --no-deps web npm run check
if errorlevel 1 exit /b 1
docker compose run --rm --build --no-deps backend npm run check
exit /b %errorlevel%

:format
docker compose run --rm --no-deps --volume "%CD%\web:/work" --workdir /work web /app/node_modules/.bin/biome check --write .
exit /b %errorlevel%

:build
docker compose --profile prod build web-prod
exit /b %errorlevel%

:prod
echo Production version: http://localhost:3001   Press Ctrl+C to stop.
docker compose --profile prod up --build web-prod
exit /b %errorlevel%

:add
if "%ARGS%"=="" (
  echo Say which package to add, for example: dev add zod
  exit /b 1
)
docker compose run --rm --no-deps --volume "%CD%\web:/work" --workdir /work web npm install --package-lock-only --save-exact %ARGS%
if errorlevel 1 exit /b 1
echo Added. Run "dev restart" to use it.
exit /b 0

:admin
if "%~3"=="" (
  echo Say the email and a password, for example: dev admin you@example.com a-long-password
  exit /b 1
)
call :need_backend
if errorlevel 1 exit /b 1
docker compose exec backend npx medusa user --email "%~2" --password "%~3"
exit /b %errorlevel%

:sample
call :need_backend
if errorlevel 1 exit /b 1
docker compose exec backend npx medusa exec ./src/scripts/add-sample-shops.ts
exit /b %errorlevel%

:accounts
call :need_backend
if errorlevel 1 exit /b 1
docker compose exec -T backend node accounts.mjs > "%TEMP%\market-accounts.txt"
set "RESULT=%errorlevel%"
if "%RESULT%"=="0" clip < "%TEMP%\market-accounts.txt"
del "%TEMP%\market-accounts.txt"
if "%RESULT%"=="0" echo Copied. In Vercel's settings, paste it as the value of ACCOUNTS. Treat it like a password.
exit /b %RESULT%

:need_backend
docker compose up --build --detach --wait backend
if not errorlevel 1 exit /b 0
echo.
echo The backend did not start. Its last messages:
docker compose logs --no-color --tail 40 backend
exit /b 1

:shell
docker compose exec web sh
exit /b %errorlevel%

:help
call :show_help
exit /b 0

:show_help
echo Usage: dev COMMAND      (in PowerShell: .\dev COMMAND)
echo.
echo   up        Run everything and stay attached. Ctrl+C stops it
echo   start     Run everything in the background and give the terminal back
echo   stop      Pause the containers without deleting them
echo   down      Stop and delete the containers. Data in volumes is kept
echo   restart   down, then start
echo   status    List the containers and their state
echo   logs      Follow the logs. Ctrl+C leaves, the app keeps running
echo   open      Open the site in your browser
echo.
echo   test      Run the backend tests, then the browser tests
echo   check     Check code style and types
echo   format    Fix code style
echo   add NAME  Add an npm package to the site, for example: dev add zod
echo   shell     Open a terminal inside the web container
echo   admin     Create an admin: dev admin EMAIL PASSWORD. They sign in at /office
echo   accounts  Copy all accounts as one line, for the live site
echo   sample    Add eleven sample vendors with open shops and products
echo.
echo   build     Build the production image
echo   prod      Run the production version on http://localhost:3001
exit /b 0
