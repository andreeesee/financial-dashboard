# Local Testing Guide

Complete step-by-step guide to test the Financial Dashboard locally before deploying to your VPS.

## ⏱️ Total Time: ~30-45 minutes

---

## 📋 Prerequisites Checklist

Before starting, ensure you have:

- [ ] **Docker Desktop** installed and running
  ```powershell
  docker --version
  docker-compose --version
  ```
  
- [ ] **Git** installed
  ```powershell
  git --version
  ```
  
- [ ] **Node.js 20+** (optional, for local development)
  ```powershell
  node --version
  npm --version
  ```

- [ ] **Google Sheets API credentials** (credentials.json)
  - Download from: https://console.cloud.google.com/
  - Instructions in SECURITY.md

- [ ] **curl** or **Postman** for API testing (optional but helpful)

---

## 🚀 Phase 1: Initial Setup (5-10 minutes)

### Step 1: Clone the Repository

```powershell
# Clone from GitHub
git clone https://github.com/andreeesee/financial-dashboard.git
cd financial-dashboard

# Or use your local copy
cd d:\VSS\financial-dashboard
```

### Step 2: Create Environment Files

```powershell
# Create .env files from templates
Copy-Item .env.example .env
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

### Step 3: Edit Root .env File

```powershell
# Open .env in your editor
notepad .env
```

**Set these values:**
```env
POSTGRES_PASSWORD=your_test_password_12345
POSTGRES_USER=admin_user
POSTGRES_DB=financial_tracker
PORT=5000
NODE_ENV=development
VITE_API_URL=/api
DOMAIN=localhost
GOOGLE_CREDENTIALS_PATH=./.local/google-credentials.json
```

### Step 4: Add Google Credentials

```powershell
# Create .local directory
mkdir -p .local

# Copy your credentials
Copy-Item "C:\path\to\your\credentials.json" ".local\google-credentials.json"

# Verify it exists
Test-Path ".local\google-credentials.json"
```

### Step 5: Start Docker Services

```powershell
# Build images (first time only)
docker-compose build

# Start all services in background
docker-compose up -d

# Verify services started
docker-compose ps
```

**Expected output:**
```
NAME                 STATUS
financial_postgres   Up (healthy)
financial_backend    Up
financial_frontend   Up
```

---

## ✅ Phase 2: Verification (5-10 minutes)

### Option A: Run Health Check Script (Recommended)

```powershell
# On Windows PowerShell
.\health-check.ps1

# Or on Linux/Mac
./health-check.sh
```

**Expected output:**
```
✓ Docker daemon running
✓ Container financial_postgres: RUNNING
✓ Container financial_backend: RUNNING
✓ Container financial_frontend: RUNNING
✓ Backend Health: OK (HTTP 200)
✓ Backend API: OK (HTTP 200)
✓ Frontend: OK (HTTP 200)
✓ PostgreSQL Connection: READY
```

### Option B: Manual Verification

**1. Check all containers are running:**
```powershell
docker-compose ps
```

**2. Check backend logs for errors:**
```powershell
docker-compose logs backend-api
```

Look for:
```
✓ 🚀 Backend Active on Port 5000
✓ 📊 Spreadsheet ID: 1gp17P_xcGXEY1hn4Nn5qts0K13NoUP8UPVqgBDfHoEU
✓ 🔐 Node Env: development
```

**3. Check frontend logs:**
```powershell
docker-compose logs frontend-app
```

**4. Check database logs:**
```powershell
docker-compose logs postgres-db
```

Look for:
```
✓ database system is ready to accept connections
```

---

## 🌐 Phase 3: Functional Testing (10-15 minutes)

### Test 1: Frontend Access

**In your browser:**
```
http://localhost
```

**Expected:**
- ✅ Financial Dashboard loads
- ✅ No console errors
- ✅ Can see dashboard UI
- ✅ Charts and tables visible

**If it fails:**
```powershell
# Check frontend logs
docker-compose logs frontend-app

# Rebuild frontend
docker-compose rebuild frontend-app
docker-compose up -d frontend-app
```

---

### Test 2: Backend Health Check

**Method 1: Browser**
```
http://localhost/health
```

**Expected:** 
```json
{
  "status": "OK",
  "timestamp": "2026-07-12T23:00:00.000Z"
}
```

**Method 2: PowerShell**
```powershell
curl http://localhost:5000/health -UseBasicParsing
```

---

### Test 3: API Endpoints

**Use PowerShell or Postman to test these endpoints:**

#### 3a. Get Summary
```powershell
$response = Invoke-WebRequest -Uri "http://localhost/api/financial/getSummary" `
  -UseBasicParsing -ErrorAction SilentlyContinue

$response.Content | ConvertFrom-Json | Format-Table
```

**Expected response:**
```json
{
  "total_statements": 150,
  "total_cards": 5,
  "total_banks": 3,
  "total_balance": 45000.50,
  "total_min_due": 2500.00,
  "total_points": 125000
}
```

#### 3b. Get Statements
```powershell
$response = Invoke-WebRequest -Uri "http://localhost/api/financial/getStatements?limit=5" `
  -UseBasicParsing -ErrorAction SilentlyContinue

$response.Content | ConvertFrom-Json | Format-Table
```

**Expected:** Array of statements with bank, balance, date, etc.

#### 3c. Get Balance by Bank
```powershell
$response = Invoke-WebRequest -Uri "http://localhost/api/financial/getBalanceByBank" `
  -UseBasicParsing -ErrorAction SilentlyContinue

$response.Content | ConvertFrom-Json | Format-Table
```

**Expected:** Array with balance per card/bank

#### 3d. Get Balance Trend
```powershell
$response = Invoke-WebRequest -Uri "http://localhost/api/financial/getBalanceTrend" `
  -UseBasicParsing -ErrorAction SilentlyContinue

$response.Content | ConvertFrom-Json | Format-Table
```

**Expected:** Time series data for charts

#### 3e. Get Paid Status
```powershell
$response = Invoke-WebRequest -Uri "http://localhost/api/financial/getPaidStatus?year=2024&month=7" `
  -UseBasicParsing -ErrorAction SilentlyContinue

$response.Content | ConvertFrom-Json
```

**Expected:** Array of paid card keys (empty if none marked paid)

#### 3f. Toggle Paid Status (POST)
```powershell
$body = @{
    cardKey = "CARD_TEST_001"
    year = 2024
    month = 7
    paid = $true
} | ConvertTo-Json

$response = Invoke-WebRequest -Uri "http://localhost/api/financial/togglePaidStatus" `
  -Method POST `
  -Headers @{"Content-Type"="application/json"} `
  -Body $body `
  -UseBasicParsing -ErrorAction SilentlyContinue

$response.Content | ConvertFrom-Json
```

**Expected:** `{ "ok": true }`

---

### Test 4: Database Connection

**Connect to database:**
```powershell
docker-compose exec postgres-db psql -U admin_user -d financial_tracker
```

**Inside psql, run these commands:**
```sql
-- List all tables
\dt

-- Check cc_paid_status table
SELECT * FROM cc_paid_status;

-- Check if we can insert data
INSERT INTO cc_paid_status (card_key, billing_year, billing_month) 
VALUES ('TEST_CARD', 2024, 7);

-- Verify insert
SELECT * FROM cc_paid_status WHERE card_key = 'TEST_CARD';

-- Clean up test data
DELETE FROM cc_paid_status WHERE card_key = 'TEST_CARD';

-- Exit
\q
```

**Expected:**
- ✅ Can connect to database
- ✅ Tables exist
- ✅ Can insert/select data
- ✅ Triggers work (check updated_at timestamp)

---

### Test 5: Frontend UI Functionality

**In the browser at http://localhost:**

1. **Dashboard loads:**
   - [ ] See financial summary cards
   - [ ] See charts loading
   - [ ] See statements table

2. **Try navigating:**
   - [ ] Click different tabs
   - [ ] Scroll through statements
   - [ ] View balance by bank

3. **Check network requests:**
   - [ ] Open DevTools (F12)
   - [ ] Go to Network tab
   - [ ] Look for API calls to `/api/financial/*`
   - [ ] All should be HTTP 200

4. **Console check:**
   - [ ] No red errors in console
   - [ ] No broken image/asset 404s

---

## 🐛 Phase 4: Troubleshooting

### Issue: Containers won't start

```powershell
# View detailed error logs
docker-compose logs

# Try rebuilding everything
docker-compose down -v
docker-compose build --no-cache
docker-compose up -d

# Check if ports are already in use
netstat -ano | findstr ":80\|:5000\|:5432"
```

### Issue: Database connection error

```powershell
# Check database is healthy
docker-compose exec postgres-db pg_isready -U admin_user

# View database logs
docker-compose logs postgres-db

# Try restarting just the database
docker-compose restart postgres-db

# Wait a moment, then check backend logs
docker-compose logs backend-api
```

### Issue: API returns 500 error

```powershell
# View backend logs to see the error
docker-compose logs backend-api -f

# Check if Google credentials file exists
Test-Path ".local/google-credentials.json"

# Verify the path in .env matches
type .env | findstr GOOGLE_CREDENTIALS
```

### Issue: Frontend won't load (blank page)

```powershell
# Check frontend build
docker-compose logs frontend-app

# Verify Nginx is serving files
docker-compose exec frontend-app ls /usr/share/nginx/html

# Try rebuilding frontend
docker-compose rebuild frontend-app
docker-compose up -d frontend-app
```

### Issue: Health check script fails

```powershell
# Run with verbose output
.\health-check.ps1 -Verbose

# Check individual containers
docker ps --filter "name=financial"

# Test API directly
curl http://localhost:5000/health

# Test frontend
curl http://localhost/ -UseBasicParsing
```

---

## 📊 Phase 5: Performance Testing

### Test with Load

```powershell
# Install Apache Bench (if available)
# Or use a simple PowerShell loop

# Test API performance (100 requests)
for ($i = 0; $i -lt 100; $i++) {
    Invoke-WebRequest -Uri "http://localhost/api/financial/getSummary" `
      -UseBasicParsing -ErrorAction SilentlyContinue | Out-Null
    Write-Host "Request $i completed"
}

# Monitor resource usage
docker stats
```

---

## 🔄 Phase 6: Integration Testing

### Test Complete Workflow

```powershell
# 1. Frontend loads
curl http://localhost/ -UseBasicParsing

# 2. API responds
curl http://localhost/api/financial/getSummary -UseBasicParsing

# 3. Database works
docker-compose exec postgres-db psql -U admin_user -d financial_tracker -c "SELECT COUNT(*) FROM cc_paid_status"

# 4. Mark something as paid
$body = @{ cardKey="TEST"; year=2024; month=7; paid=$true } | ConvertTo-Json
Invoke-WebRequest -Uri "http://localhost/api/financial/togglePaidStatus" `
  -Method POST -Headers @{"Content-Type"="application/json"} `
  -Body $body -UseBasicParsing

# 5. Verify it was saved
curl "http://localhost/api/financial/getPaidStatus?year=2024&month=7" -UseBasicParsing
```

---

## ✨ Phase 7: Pre-Production Checklist

Before deploying to VPS, verify:

- [ ] **Docker** - All containers start and stay healthy
- [ ] **Frontend** - Loads at localhost without errors
- [ ] **API** - All endpoints respond with correct data
- [ ] **Database** - Can connect and perform CRUD operations
- [ ] **Health Check** - Passes all verifications
- [ ] **Logs** - No ERROR or WARN messages (excluding info logs)
- [ ] **Environment** - All .env variables are correct
- [ ] **Credentials** - Google credentials file is present and valid
- [ ] **Performance** - No slowness under light load
- [ ] **Security** - No sensitive data in logs
- [ ] **Network** - Can access frontend and API from browser

---

## 🧹 Cleanup Commands

**To stop services without deleting data:**
```powershell
docker-compose stop
```

**To stop and remove containers (keeps volumes):**
```powershell
docker-compose down
```

**To completely clean up (deletes everything):**
```powershell
docker-compose down -v
```

**To view container statistics:**
```powershell
docker stats
```

**To view logs in real-time:**
```powershell
docker-compose logs -f
```

**To follow specific service logs:**
```powershell
docker-compose logs -f backend-api
docker-compose logs -f frontend-app
docker-compose logs -f postgres-db
```

---

## 🚀 Next Steps After Local Testing

Once everything works locally:

1. **Review Logs** - Check for any warnings or errors
2. **Document Issues** - Note any problems you fixed
3. **Test Again** - Run full test suite one more time
4. **Commit Changes** - If you made any adjustments
5. **Deploy to VPS** - Follow DEPLOYMENT.md

---

## 📞 Quick Reference

| What | Command |
|------|---------|
| Start services | `docker-compose up -d` |
| Stop services | `docker-compose stop` |
| View logs | `docker-compose logs -f` |
| Health check | `.\health-check.ps1` |
| Connect to DB | `docker-compose exec postgres-db psql -U admin_user -d financial_tracker` |
| Test API | `curl http://localhost/api/financial/getSummary -UseBasicParsing` |
| Rebuild all | `docker-compose build --no-cache && docker-compose up -d` |
| Reset everything | `docker-compose down -v && docker-compose build && docker-compose up -d` |

---

**You're ready to test! Start with Phase 1 and work through each phase. Good luck! 🚀**
