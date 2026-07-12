# 🚀 RUN LOCALLY IN WINDOWS - STEP BY STEP

Complete guide to run your Financial Dashboard locally on Windows with Docker.

---

## ⚡ SUPER QUICK START (If everything is already set up)

```powershell
cd d:\VSS\financial-dashboard
docker-compose build
docker-compose up -d
.\test-local.ps1
# Then open: http://localhost
```

---

## 📋 PREREQUISITES

### 1. Docker Desktop Installed?

Check if Docker is installed:
```powershell
docker --version
```

Should show something like: `Docker version 29.4.0`

**If not installed:**
- Download: https://www.docker.com/products/docker-desktop
- Install and start Docker Desktop
- Wait for "Docker Desktop is running" message

### 2. Docker Compose Installed?

Check:
```powershell
docker-compose --version
```

Should show version (comes with Docker Desktop)

### 3. Start Docker Desktop

- Click Docker Desktop icon in system tray
- Wait for it to start (~30 seconds)
- Check system tray - should show Docker icon is active

---

## 🔧 STEP 1: SETUP ENVIRONMENT FILES (5 MINUTES)

### Create Root .env File

```powershell
cd d:\VSS\financial-dashboard

# Copy template
Copy-Item .env.example .env

# Edit the file
notepad .env
```

Update these values:
```
POSTGRES_PASSWORD=YourStrongPassword123!
DOMAIN=localhost
NODE_ENV=development
```

Save the file (Ctrl+S)

### Create Backend .env File

```powershell
# Copy template
Copy-Item backend\.env.example backend\.env

# Edit the file
notepad backend\.env
```

Update these values:
```
DATABASE_URL=postgresql://postgres:YourStrongPassword123!@postgres-db:5432/financial_db
NODE_ENV=development
GOOGLE_CREDENTIALS_PATH=/app/google-credentials.json
SPREADSHEET_ID=YOUR_GOOGLE_SHEET_ID_HERE
```

**How to get SPREADSHEET_ID:**
1. Open your Google Sheet
2. Look at the URL: `https://docs.google.com/spreadsheets/d/[THIS_IS_ID]/edit`
3. Copy the ID from URL
4. Paste into SPREADSHEET_ID

Save the file (Ctrl+S)

### Create Frontend .env File

```powershell
# Copy template
Copy-Item frontend\.env.example frontend\.env

# Edit the file
notepad frontend\.env
```

Update these values:
```
VITE_API_URL=http://localhost/api
VITE_ENV=development
```

Save the file (Ctrl+S)

---

## 📂 STEP 2: ADD GOOGLE CREDENTIALS (1 MINUTE)

### Do You Have google-credentials.json?

**If NO:**
1. Follow: `GOOGLE_SHEETS_SETUP.md`
2. Download credentials from Google Cloud
3. Come back here

**If YES:**
```powershell
# Copy credentials to .local/ folder
Copy-Item "C:\Users\YourName\Downloads\*.json" ".\.local\google-credentials.json"

# Verify
Test-Path ".\.local\google-credentials.json"
# Should show: True
```

---

## 🏗️ STEP 3: BUILD DOCKER IMAGES (5 MINUTES)

This step downloads and builds everything needed:

```powershell
docker-compose build
```

What you'll see:
- "Pulling from library/postgres:15"
- "Pulling from library/node:20"
- "Pulling from library/nginx"
- "[+] Building 0.0s (1/1) FINISHED"

Wait for it to complete. First time takes ~3-5 minutes.

---

## 🚀 STEP 4: START SERVICES (2 MINUTES)

```powershell
docker-compose up -d
```

What it does:
- Starts PostgreSQL database in background
- Starts Node.js backend in background
- Starts Nginx frontend in background

The `-d` flag means "detached" (runs in background)

---

## ✅ STEP 5: VERIFY EVERYTHING STARTED

```powershell
docker-compose ps
```

You should see:
```
NAME                STATUS              PORTS
postgres-db         Up 10 seconds       5432/tcp
backend-app         Up 5 seconds        5000/tcp
frontend-app        Up 3 seconds        0.0.0.0:80->80/tcp
```

**All STATUS should say "Up"**

If any say "Exited", something went wrong:
```powershell
docker-compose logs [service-name]
```

---

## 🧪 STEP 6: RUN TESTS (5 MINUTES)

### Automated Testing (Recommended)

```powershell
.\test-local.ps1
```

This checks:
- ✓ Docker working
- ✓ .env files exist
- ✓ Services running
- ✓ Database connected
- ✓ APIs responding
- ✓ Frontend loads
- ✓ Performance metrics

### Manual Testing

If automated test doesn't work:

**Test 1: Database**
```powershell
docker exec postgres-db psql -U postgres -c "SELECT 1;"
```
Expected: `1 row`

**Test 2: Backend API**
```powershell
curl http://localhost/api/financial/getSummary
```
Expected: JSON data with financial info

**Test 3: Frontend**
Open browser: `http://localhost`
Expected: Dashboard loads with charts

---

## 🌐 ACCESS YOUR DASHBOARD

Open your browser and go to:

### Frontend (Dashboard)
```
http://localhost
```
You should see your Financial Dashboard with:
- Charts and graphs
- Balance information
- Credit card data

### Backend (API)
```
http://localhost/api/financial/getSummary
```
You should see JSON data from your Google Sheet

### Health Check
```
http://localhost/health
```
You should see:
```json
{"status": "healthy", ...}
```

---

## 🔍 MONITORING & DEBUGGING

### View Logs for Backend

```powershell
# View once
docker-compose logs backend

# Watch in real-time
docker-compose logs -f backend
```

Look for: `🚀 Backend Active on Port 5000`

### View Logs for Frontend

```powershell
docker-compose logs frontend
```

Look for: `Listening on 0.0.0.0:80`

### View Logs for Database

```powershell
docker-compose logs postgres-db
```

Look for: `database system is ready to accept connections`

---

## 🛑 STOPPING & RESTARTING

### Stop All Services

```powershell
docker-compose down
```

Services stop but data is kept.

### Stop and Remove Everything

```powershell
docker-compose down -v
```

⚠️ This removes database data too!

### Restart a Service

```powershell
# Restart backend
docker-compose restart backend-app

# Restart all
docker-compose restart
```

### Start Again

```powershell
docker-compose up -d
```

---

## 🔄 REBUILDING AFTER CODE CHANGES

If you modify code and want to test changes:

### Rebuild Everything

```powershell
docker-compose build
docker-compose up -d
```

### Rebuild Just Backend

```powershell
docker-compose build backend-app
docker-compose up -d backend-app
```

### Rebuild Just Frontend

```powershell
docker-compose build frontend-app
docker-compose up -d frontend-app
```

---

## ⚠️ TROUBLESHOOTING

### Problem: "Port 80 is already in use"

Find what's using port 80:
```powershell
netstat -ano | findstr ":80"
```

Kill the process:
```powershell
taskkill /PID [PID-NUMBER] /F
```

Or change the port in `compose.yaml`:
```yaml
ports:
  - "8080:80"  # Use 8080 instead of 80
```

Then access: `http://localhost:8080`

### Problem: Docker container exits immediately

Check logs:
```powershell
docker-compose logs backend
docker-compose logs frontend
```

Look for errors. Common issues:
- Missing .env file
- Wrong SPREADSHEET_ID
- Google credentials not found

### Problem: "Cannot connect to Docker daemon"

Docker Desktop is not running:
1. Click Docker Desktop icon
2. Wait for it to start
3. Try command again

### Problem: Frontend shows blank page

Press F12 in browser to check console for errors.

Common issues:
- Backend not running: Check `docker-compose ps`
- Wrong API URL: Check `frontend/.env` VITE_API_URL
- CORS issue: Check backend logs

### Problem: API returns 500 error

Check backend logs:
```powershell
docker-compose logs backend
```

Common issues:
- Google credentials missing
- SPREADSHEET_ID wrong
- Google Sheet not shared
- Database not connected

---

## 📝 QUICK REFERENCE

| Task | Command |
|------|---------|
| Start | `docker-compose up -d` |
| Stop | `docker-compose down` |
| Status | `docker-compose ps` |
| Logs | `docker-compose logs -f` |
| Rebuild | `docker-compose build && docker-compose up -d` |
| Test | `.\test-local.ps1` |
| Clean | `docker-compose down -v` |

---

## 🎯 FULL WORKFLOW

```powershell
# 1. Navigate to project
cd d:\VSS\financial-dashboard

# 2. Setup .env files (if not done)
# Copy-Item .env.example .env
# (Edit .env with your settings)

# 3. Add Google credentials
# Copy-Item "Downloads\*.json" ".\.local\google-credentials.json"

# 4. Build
docker-compose build

# 5. Start
docker-compose up -d

# 6. Wait 30 seconds for services to start

# 7. Test
.\test-local.ps1

# 8. Open browser
# http://localhost

# 9. Check logs if needed
# docker-compose logs -f backend
```

---

## ✨ SUCCESS INDICATORS

Everything works when:

✅ `docker-compose ps` shows all services "Up"
✅ `http://localhost` loads dashboard
✅ `http://localhost/api/financial/getSummary` returns JSON
✅ No errors in browser console (F12)
✅ No errors in `docker-compose logs`
✅ Dashboard shows your financial data

---

## 🎉 YOU'RE DONE!

Your Financial Dashboard is now running locally!

- **Frontend**: http://localhost
- **Backend**: http://localhost/api
- **Health**: http://localhost/health

Next step: Deploy to VPS (see DEPLOYMENT.md)

---

## 📚 MORE HELP

- Local Testing Guide: `LOCAL_TESTING.md`
- Docker Commands: `QUICK_REFERENCE.md`
- Production Deployment: `DEPLOYMENT.md`
- Security: `SECURITY.md`
- Google Sheets: `GOOGLE_SHEETS_SETUP.md`

---

**Questions?** Check the troubleshooting section above or read the full guides.
