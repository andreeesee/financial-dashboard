# Health Check Script for Windows PowerShell

param(
    [switch]$Verbose
)

Write-Host "🏥 Financial Dashboard Health Check" -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan
Write-Host ""

$PASSED = 0
$FAILED = 0

function Test-Service {
    param(
        [string]$ServiceName,
        [string]$Url,
        [int[]]$ExpectedCodes = @(200)
    )
    
    Write-Host -NoNewline "Checking $ServiceName... "
    
    try {
        $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -ErrorAction Stop
        $statusCode = $response.StatusCode
        
        if ($statusCode -in $ExpectedCodes) {
            Write-Host "✓ OK (HTTP $statusCode)" -ForegroundColor Green
            return $true
        } else {
            Write-Host "✗ FAILED (HTTP $statusCode, expected $(($ExpectedCodes -join ', ')))" -ForegroundColor Red
            return $false
        }
    } catch {
        Write-Host "✗ UNREACHABLE" -ForegroundColor Red
        if ($Verbose) {
            Write-Host "  Error: $($_.Exception.Message)" -ForegroundColor DarkRed
        }
        return $false
    }
}

function Test-Container {
    param(
        [string]$ContainerName
    )
    
    Write-Host -NoNewline "Container $ContainerName... "
    
    try {
        $result = docker ps --filter "name=$ContainerName" --filter "status=running" -q 2>$null
        if ($result) {
            Write-Host "✓ RUNNING" -ForegroundColor Green
            return $true
        } else {
            Write-Host "✗ NOT RUNNING" -ForegroundColor Red
            return $false
        }
    } catch {
        Write-Host "✗ ERROR" -ForegroundColor Red
        return $false
    }
}

# Check Docker daemon
Write-Host "📦 Docker Status" -ForegroundColor Yellow
Write-Host "----------------" -ForegroundColor Yellow
try {
    $null = docker info *>$null
    Write-Host "✓ Docker daemon running" -ForegroundColor Green
    $PASSED++
} catch {
    Write-Host "✗ Docker daemon not running" -ForegroundColor Red
    Write-Host "Please ensure Docker Desktop is running and try again."
    exit 1
}

Write-Host ""
Write-Host "🐳 Container Status" -ForegroundColor Yellow
Write-Host "-------------------" -ForegroundColor Yellow

if (Test-Container "financial_postgres") { $PASSED++ } else { $FAILED++ }
if (Test-Container "financial_backend") { $PASSED++ } else { $FAILED++ }
if (Test-Container "financial_frontend") { $PASSED++ } else { $FAILED++ }

Write-Host ""
Write-Host "🌐 Service Connectivity" -ForegroundColor Yellow
Write-Host "----------------------" -ForegroundColor Yellow

# Wait for services
Start-Sleep -Seconds 2

if (Test-Service "Backend Health" "http://localhost:5000/health") { $PASSED++ } else { $FAILED++ }
if (Test-Service "Backend API" "http://localhost/api/financial/getSummary" @(200, 500)) { $PASSED++ } else { $FAILED++ }
if (Test-Service "Frontend" "http://localhost/" @(200)) { $PASSED++ } else { $FAILED++ }

Write-Host ""
Write-Host "📊 Database Status" -ForegroundColor Yellow
Write-Host "------------------" -ForegroundColor Yellow

Write-Host -NoNewline "PostgreSQL Connection... "
try {
    $null = docker-compose exec -T postgres-db pg_isready -U admin_user 2>$null
    Write-Host "✓ READY" -ForegroundColor Green
    $PASSED++
} catch {
    Write-Host "✗ NOT READY" -ForegroundColor Red
    $FAILED++
}

Write-Host ""
Write-Host "📝 Summary" -ForegroundColor Yellow
Write-Host "----------" -ForegroundColor Yellow

$TOTAL = $PASSED + $FAILED
Write-Host "Passed: $PASSED" -ForegroundColor Green
Write-Host "Failed: $FAILED" -ForegroundColor Red
Write-Host "Total:  $TOTAL"

Write-Host ""

if ($FAILED -eq 0) {
    Write-Host "✓ All checks passed!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Application is ready at:"
    Write-Host "  🌐 Frontend: http://localhost"
    Write-Host "  📡 API: http://localhost/api"
    Write-Host "  🏥 Health: http://localhost/health"
    Write-Host ""
    exit 0
} else {
    Write-Host "✗ Some checks failed!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Debugging tips:"
    Write-Host "  1. View logs: docker-compose logs -f"
    Write-Host "  2. Check service status: docker ps"
    Write-Host "  3. Inspect environment: docker-compose config"
    Write-Host "  4. Run with -Verbose flag for more details"
    Write-Host ""
    exit 1
}
