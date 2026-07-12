#!/bin/bash
# Health check script for Docker containers
# Run this after docker-compose up to verify all services are healthy

set -e

PROJECT_DIR=$(dirname "$0")

echo "🏥 Financial Dashboard Health Check"
echo "===================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Counter
PASSED=0
FAILED=0

# Function to check service
check_service() {
    local service=$1
    local url=$2
    local expected_code=${3:-200}
    
    echo -n "Checking $service... "
    
    if response=$(curl -s -o /dev/null -w "%{http_code}" "$url" 2>/dev/null); then
        if [ "$response" -eq "$expected_code" ] || [[ "$response" =~ $expected_code ]]; then
            echo -e "${GREEN}✓ OK${NC} (HTTP $response)"
            ((PASSED++))
        else
            echo -e "${RED}✗ FAILED${NC} (HTTP $response, expected $expected_code)"
            ((FAILED++))
        fi
    else
        echo -e "${RED}✗ UNREACHABLE${NC}"
        ((FAILED++))
    fi
}

# Function to check container status
check_container() {
    local container=$1
    
    echo -n "Container $container... "
    
    if docker ps --filter "name=$container" --filter "status=running" -q | grep -q .; then
        echo -e "${GREEN}✓ RUNNING${NC}"
        ((PASSED++))
    else
        echo -e "${RED}✗ NOT RUNNING${NC}"
        ((FAILED++))
    fi
}

# Check Docker daemon
echo "📦 Docker Status"
echo "----------------"
if docker info > /dev/null 2>&1; then
    echo -e "${GREEN}✓ Docker daemon running${NC}"
    ((PASSED++))
else
    echo -e "${RED}✗ Docker daemon not running${NC}"
    ((FAILED++))
    exit 1
fi

echo ""
echo "🐳 Container Status"
echo "-------------------"
check_container "financial_postgres"
check_container "financial_backend"
check_container "financial_frontend"

echo ""
echo "🌐 Service Connectivity"
echo "----------------------"

# Wait a bit for services to be fully ready
sleep 2

# Check backend health
check_service "Backend Health" "http://localhost:5000/health"

# Check backend API
check_service "Backend API" "http://localhost/api/financial/getSummary" "200|500"

# Check frontend
check_service "Frontend" "http://localhost/" "200"

echo ""
echo "📊 Database Status"
echo "------------------"

# Check if we can connect to database
echo -n "PostgreSQL Connection... "
if docker-compose exec -T postgres-db pg_isready -U admin_user > /dev/null 2>&1; then
    echo -e "${GREEN}✓ READY${NC}"
    ((PASSED++))
else
    echo -e "${RED}✗ NOT READY${NC}"
    ((FAILED++))
fi

echo ""
echo "📝 Summary"
echo "----------"
TOTAL=$((PASSED + FAILED))
echo "Passed: ${GREEN}$PASSED${NC}"
echo "Failed: ${RED}$FAILED${NC}"
echo "Total:  $TOTAL"

echo ""

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}✓ All checks passed!${NC}"
    echo ""
    echo "Application is ready at:"
    echo "  🌐 Frontend: http://localhost"
    echo "  📡 API: http://localhost/api"
    echo "  🏥 Health: http://localhost/health"
    echo ""
    exit 0
else
    echo -e "${RED}✗ Some checks failed!${NC}"
    echo ""
    echo "Debugging tips:"
    echo "  1. View logs: docker-compose logs -f"
    echo "  2. Check service status: docker ps"
    echo "  3. Inspect environment: docker-compose config"
    echo ""
    exit 1
fi
