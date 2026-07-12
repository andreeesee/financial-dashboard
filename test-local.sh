#!/usr/bin/env bash
# Quick local testing script for Linux/Mac
# Run: chmod +x test-local.sh && ./test-local.sh

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}"
echo "╔════════════════════════════════════════════════════════════╗"
echo "║                                                            ║"
echo "║     Financial Dashboard - Local Testing Script            ║"
echo "║                                                            ║"
echo "╚════════════════════════════════════════════════════════════╝"
echo -e "${NC}"

# Phase 1: Check Prerequisites
echo -e "\n${YELLOW}[Phase 1] Checking Prerequisites...${NC}"
echo ""

# Check Docker
if command -v docker &> /dev/null; then
    echo -e "${GREEN}✓${NC} Docker installed: $(docker --version)"
else
    echo -e "${RED}✗${NC} Docker not found. Please install Docker Desktop."
    exit 1
fi

# Check Docker Compose
if command -v docker-compose &> /dev/null; then
    echo -e "${GREEN}✓${NC} Docker Compose installed: $(docker-compose --version)"
else
    echo -e "${RED}✗${NC} Docker Compose not found."
    exit 1
fi

# Check Docker daemon
if docker info > /dev/null 2>&1; then
    echo -e "${GREEN}✓${NC} Docker daemon is running"
else
    echo -e "${RED}✗${NC} Docker daemon is not running. Please start Docker."
    exit 1
fi

# Check .env files
echo ""
echo -e "${YELLOW}[Phase 2] Checking Configuration Files...${NC}"
echo ""

if [ -f ".env" ]; then
    echo -e "${GREEN}✓${NC} .env file exists"
else
    echo -e "${YELLOW}!${NC} .env file not found. Creating from template..."
    cp .env.example .env
    echo -e "${GREEN}✓${NC} Created .env from template. EDIT THIS FILE!"
fi

if [ -f "backend/.env" ]; then
    echo -e "${GREEN}✓${NC} backend/.env exists"
else
    cp backend/.env.example backend/.env
    echo -e "${GREEN}✓${NC} Created backend/.env from template"
fi

if [ -f "frontend/.env" ]; then
    echo -e "${GREEN}✓${NC} frontend/.env exists"
else
    cp frontend/.env.example frontend/.env
    echo -e "${GREEN}✓${NC} Created frontend/.env from template"
fi

# Check Google credentials
if [ -f ".local/google-credentials.json" ]; then
    echo -e "${GREEN}✓${NC} Google credentials found"
else
    echo -e "${YELLOW}!${NC} Google credentials not found at .local/google-credentials.json"
    echo -e "${YELLOW}   Create .local/ directory and add your credentials.json file"
    mkdir -p .local
fi

# Phase 3: Build and Start Services
echo ""
echo -e "${YELLOW}[Phase 3] Building and Starting Services...${NC}"
echo ""

echo "Building Docker images..."
docker-compose build

echo ""
echo "Starting services..."
docker-compose up -d

# Phase 4: Wait for services to be healthy
echo ""
echo -e "${YELLOW}[Phase 4] Waiting for Services to Be Ready...${NC}"
echo ""

sleep 5

echo "Checking service status..."
docker-compose ps

# Phase 5: Run Health Checks
echo ""
echo -e "${YELLOW}[Phase 5] Running Health Checks...${NC}"
echo ""

sleep 3

# Check database
echo -n "Database: "
if docker-compose exec -T postgres-db pg_isready -U admin_user > /dev/null 2>&1; then
    echo -e "${GREEN}✓ READY${NC}"
else
    echo -e "${RED}✗ NOT READY${NC}"
    echo "Database logs:"
    docker-compose logs postgres-db | tail -20
fi

# Check backend health
echo -n "Backend Health: "
if curl -s http://localhost:5000/health > /dev/null 2>&1; then
    echo -e "${GREEN}✓ OK${NC}"
else
    echo -e "${RED}✗ FAILED${NC}"
    echo "Backend logs:"
    docker-compose logs backend-api | tail -20
fi

# Check API
echo -n "Backend API: "
if curl -s http://localhost/api/financial/getSummary | grep -q "total_statements"; then
    echo -e "${GREEN}✓ RESPONDING${NC}"
else
    echo -e "${RED}✗ NOT RESPONDING${NC}"
fi

# Check frontend
echo -n "Frontend: "
if curl -s http://localhost/ | grep -q "html"; then
    echo -e "${GREEN}✓ LOADING${NC}"
else
    echo -e "${RED}✗ NOT LOADING${NC}"
fi

# Phase 6: Test API Endpoints
echo ""
echo -e "${YELLOW}[Phase 6] Testing API Endpoints...${NC}"
echo ""

echo "Testing /api/financial/getSummary:"
curl -s http://localhost/api/financial/getSummary | jq '.' || echo "Could not parse response"

echo ""
echo "Testing /api/financial/getStatements?limit=2:"
curl -s "http://localhost/api/financial/getStatements?limit=2" | jq '.[] | {bank, balance}' | head -10

echo ""
echo "Testing /api/financial/getBalanceByBank:"
curl -s http://localhost/api/financial/getBalanceByBank | jq '.[] | {bank, balance}' | head -10

# Phase 7: Summary
echo ""
echo -e "${BLUE}"
echo "╔════════════════════════════════════════════════════════════╗"
echo "║                                                            ║"
echo "║            ✅ LOCAL TESTING COMPLETE                      ║"
echo "║                                                            ║"
echo "╚════════════════════════════════════════════════════════════╝"
echo -e "${NC}"

echo ""
echo "Access your application:"
echo "  🌐 Frontend:  http://localhost"
echo "  📡 API:       http://localhost/api"
echo "  🏥 Health:    http://localhost/health"
echo ""

echo "Useful commands:"
echo "  Stop services:      docker-compose stop"
echo "  View logs:          docker-compose logs -f"
echo "  Backend logs:       docker-compose logs -f backend-api"
echo "  Connect to DB:      docker-compose exec postgres-db psql -U admin_user -d financial_tracker"
echo "  Reset everything:   docker-compose down -v && docker-compose build && docker-compose up -d"
echo ""

echo "Next steps:"
echo "  1. Open http://localhost in your browser"
echo "  2. Review the dashboard"
echo "  3. Check API responses in the Network tab (DevTools)"
echo "  4. When ready, follow DEPLOYMENT.md to deploy to VPS"
echo ""
