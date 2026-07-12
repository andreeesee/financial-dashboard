# Quick local testing script for Windows PowerShell
# Run: .\test-local.ps1

param(
    [switch]$Verbose
)

# Color functions
function Write-Success {
    param([string]$Message)
    Write-Host "✓ $Message" -ForegroundColor Green
}

function Write-Error {
    param([string]$Message)
    Write-Host "✗ $Message" -ForegroundColor Red
}

function Write-Warning {
    param([string]$Message)
    Write-Host "! $Message" -ForegroundColor Yellow
}

function Write-Info {
    param([string]$Message)
    Write-Host "  $Message" -ForegroundColor Cyan
}

Write-Host ""
Write-Host "╔════════════════════════════════════════════════════════════╗" -ForegroundColor Blue
Write-Host "║                                                            ║" -ForegroundColor Blue
Write-Host "║     Financial Dashboard - Local Testing Script            ║" -ForegroundColor Blue
Write-Host "║                                                            ║" -ForegroundColor Blue
Write-Host "╚════════════════════════════════════════════════════════════╝" -ForegroundColor Blue
Write-Host ""

# Phase 1: Check Prerequisites
Write-Host "[Phase 1] Checking Prerequisites..." -ForegroundColor Yellow
Write-Host ""

# Check Docker
try {
    $dockerVersion = docker --version 2>$null
    Write-Success "Docker installed: $dockerVersion"
} catch {
    Write-Error "Docker not found. Please install Docker Desktop."
    exit 1
}

# Check Docker Compose
try {
    $composeVersion = docker-compose --version 2>$null
    Write-Success "Docker Compose installed: $composeVersion"
} catch {
    Write-Error "Docker Compose not found."
    exit 1
}

# Check Docker daemon
try {
    $null = docker info 2>$null
    Write-Success "Docker daemon is running"
} catch {
    Write-Error "Docker daemon is not running. Please start Docker Desktop."
    exit 1
}

# Phase 2: Check Configuration Files
Write-Host ""
Write-Host "[Phase 2] Checking Configuration Files..." -ForegroundColor Yellow
Write-Host ""

if (Test-Path ".env") {
    Write-Success ".env file exists"
} else {
    Write-Warning ".env file not found. Creating from template..."
    Copy-Item .env.example .env
    Write-Success "Created .env from template. EDIT THIS FILE!"
}

if (Test-Path "backend\.env") {
    Write-Success "backend\.env exists"
} else {
    Copy-Item backend\.env.example backend\.env
    Write-Success "Created backend\.env from template"
}

if (Test-Path "frontend\.env") {
    Write-Success "frontend\.env exists"
} else {
    Copy-Item frontend\.env.example frontend\.env
    Write-Success "Created frontend\.env from template"
}

# Check Google credentials
if (Test-Path ".local\google-credentials.json") {
    Write-Success "Google credentials found"
} else {
    Write-Warning "Google credentials not found at .local\google-credentials.json"
    Write-Info "Create .local\ directory and add your credentials.json file"
    mkdir -Force .local | Out-Null
}

# Phase 3: Build and Start Services
Write-Host ""
Write-Host "[Phase 3] Building and Starting Services..." -ForegroundColor Yellow
Write-Host ""

Write-Host "Building Docker images..." -ForegroundColor Cyan
docker-compose build

Write-Host ""
Write-Host "Starting services..." -ForegroundColor Cyan
docker-compose up -d

# Phase 4: Wait for services to be healthy
Write-Host ""
Write-Host "[Phase 4] Waiting for Services to Be Ready..." -ForegroundColor Yellow
Write-Host ""

Start-Sleep -Seconds 5

Write-Host "Checking service status..." -ForegroundColor Cyan
docker-compose ps

# Phase 5: Run Health Checks
Write-Host ""
Write-Host "[Phase 5] Running Health Checks..." -ForegroundColor Yellow
Write-Host ""

Start-Sleep -Seconds 3

# Check database
Write-Host -NoNewline "Database: "
try {
    $null = docker-compose exec -T postgres-db pg_isready -U admin_user 2>$null
    Write-Success "READY"
} catch {
    Write-Error "NOT READY"
    Write-Info "Database logs:"
    docker-compose logs postgres-db | Select-Object -Last 20 | ForEach-Object { Write-Info $_ }
}

# Check backend health
Write-Host -NoNewline "Backend Health: "
try {
    $null = Invoke-WebRequest -Uri "http://localhost:5000/health" -UseBasicParsing -ErrorAction Stop
    Write-Success "OK"
} catch {
    Write-Error "FAILED"
    Write-Info "Backend logs:"
    docker-compose logs backend-api | Select-Object -Last 20 | ForEach-Object { Write-Info $_ }
}

# Check API
Write-Host -NoNewline "Backend API: "
try {
    $response = Invoke-WebRequest -Uri "http://localhost/api/financial/getSummary" -UseBasicParsing -ErrorAction Stop
    if ($response.Content -match "total_statements") {
        Write-Success "RESPONDING"
    } else {
        Write-Error "NOT RESPONDING"
    }
} catch {
    Write-Error "NOT RESPONDING"
}

# Check frontend
Write-Host -NoNewline "Frontend: "
try {
    $response = Invoke-WebRequest -Uri "http://localhost/" -UseBasicParsing -ErrorAction Stop
    if ($response.Content -match "html") {
        Write-Success "LOADING"
    } else {
        Write-Error "NOT LOADING"
    }
} catch {
    Write-Error "NOT LOADING"
}

# Phase 6: Test API Endpoints
Write-Host ""
Write-Host "[Phase 6] Testing API Endpoints..." -ForegroundColor Yellow
Write-Host ""

Write-Host "Testing /api/financial/getSummary:" -ForegroundColor Cyan
try {
    $response = Invoke-WebRequest -Uri "http://localhost/api/financial/getSummary" -UseBasicParsing -ErrorAction Stop
    $response.Content | ConvertFrom-Json | Format-Table
} catch {
    Write-Error "Could not fetch data"
}

Write-Host ""
Write-Host "Testing /api/financial/getStatements?limit=2:" -ForegroundColor Cyan
try {
    $response = Invoke-WebRequest -Uri "http://localhost/api/financial/getStatements?limit=2" -UseBasicParsing -ErrorAction Stop
    $data = $response.Content | ConvertFrom-Json
    $data | Select-Object -First 2 | Format-Table bank, balance, stmtDate
} catch {
    Write-Error "Could not fetch data"
}

Write-Host ""
Write-Host "Testing /api/financial/getBalanceByBank:" -ForegroundColor Cyan
try {
    $response = Invoke-WebRequest -Uri "http://localhost/api/financial/getBalanceByBank" -UseBasicParsing -ErrorAction Stop
    $data = $response.Content | ConvertFrom-Json
    $data | Select-Object -First 5 | Format-Table bank, balance, points
} catch {
    Write-Error "Could not fetch data"
}

# Phase 7: Summary
Write-Host ""
Write-Host "╔════════════════════════════════════════════════════════════╗" -ForegroundColor Blue
Write-Host "║                                                            ║" -ForegroundColor Blue
Write-Host "║            ✅ LOCAL TESTING COMPLETE                      ║" -ForegroundColor Blue
Write-Host "║                                                            ║" -ForegroundColor Blue
Write-Host "╚════════════════════════════════════════════════════════════╝" -ForegroundColor Blue
Write-Host ""

Write-Host "Access your application:" -ForegroundColor Cyan
Write-Info "Frontend:  http://localhost"
Write-Info "API:       http://localhost/api"
Write-Info "Health:    http://localhost/health"
Write-Host ""

Write-Host "Useful commands:" -ForegroundColor Cyan
Write-Info "Stop services:      docker-compose stop"
Write-Info "View logs:          docker-compose logs -f"
Write-Info "Backend logs:       docker-compose logs -f backend-api"
Write-Info "Connect to DB:      docker-compose exec postgres-db psql -U admin_user -d financial_tracker"
Write-Info "Reset everything:   docker-compose down -v && docker-compose build && docker-compose up -d"
Write-Host ""

Write-Host "Next steps:" -ForegroundColor Cyan
Write-Info "1. Open http://localhost in your browser"
Write-Info "2. Review the dashboard"
Write-Info "3. Check API responses in the Network tab (DevTools)"
Write-Info "4. When ready, follow DEPLOYMENT.md to deploy to VPS"
Write-Host ""
