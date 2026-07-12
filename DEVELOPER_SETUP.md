# Developer Setup Guide

Follow this checklist to set up the Financial Dashboard for local development.

## ✅ Prerequisites

- [ ] Docker Desktop installed (https://www.docker.com/products/docker-desktop)
- [ ] Docker Compose v2+
- [ ] Git installed
- [ ] Node.js 20+ (optional, for local development)
- [ ] Google Sheets API credentials (JSON file)

Verify installations:
```bash
docker --version
docker-compose --version
git --version
node --version
```

## 📥 Step 1: Clone & Setup Repository

```bash
# Clone the repository
git clone <your-repo-url>
cd financial-dashboard

# Verify project structure
ls -la
# Should contain: backend/, frontend/, postgres-init/, compose.yaml, README.md
```

## 🔑 Step 2: Environment Configuration

### Create Environment Files

```bash
# Root environment
cp .env.example .env

# Backend environment
cp backend/.env.example backend/.env

# Frontend environment
cp frontend/.env.example frontend/.env
```

### Edit Root `.env`

```bash
# Use your editor of choice
# vim .env  # or nano, code, etc.
```

**Required Settings:**
```env
POSTGRES_PASSWORD=your_secure_password  # Change this!
DOMAIN=localhost                        # For local dev
GOOGLE_CREDENTIALS_PATH=./.local/google-credentials.json
```

## 🔐 Step 3: Google Credentials

```bash
# Create credentials directory
mkdir -p .local

# Place your Google Sheets API credentials JSON file here
# It should be at: .local/google-credentials.json
cp /path/to/your/credentials.json .local/google-credentials.json

# Verify file exists
ls -la .local/google-credentials.json
```

**Important:** This file contains sensitive data. It's in `.gitignore` - NEVER commit it!

## 🚀 Step 4: Start Services

```bash
# Build Docker images (first time only)
docker-compose build

# Start all services in background
docker-compose up -d

# View logs (optional, helpful for debugging)
docker-compose logs -f
```

**Expected Output:**
```
financial_postgres is up-to-date
financial_backend is up-to-date
financial_frontend is up-to-date
```

## ✨ Step 5: Verify Installation

### Option A: Use Health Check Script

**On Linux/Mac:**
```bash
chmod +x health-check.sh
./health-check.sh
```

**On Windows (PowerShell):**
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process
.\health-check.ps1
```

### Option B: Manual Testing

```bash
# Test backend health
curl http://localhost:5000/health

# Test API
curl http://localhost/api/financial/getSummary

# Test frontend (should return HTML)
curl -I http://localhost/

# View running containers
docker ps
```

## 🌐 Step 6: Access Application

- **Frontend**: http://localhost
- **Backend API**: http://localhost/api
- **Health Check**: http://localhost/health

## 🔧 Development Workflow

### Backend Development

```bash
# Navigate to backend
cd backend

# Install dependencies (if not using Docker)
npm install

# Development mode (auto-reload)
npm run dev

# Run tests
npm run test

# Lint code
npm run lint
```

**Backend Structure:**
```
backend/
├── server.js          # Main Express server
├── package.json       # Dependencies & scripts
├── .env               # Environment variables
├── Dockerfile         # Container configuration
└── financial/         # Old TS files (reference only)
```

### Frontend Development

```bash
# Navigate to frontend
cd frontend

# Install dependencies
npm install

# Development server with hot reload
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

**Frontend Structure:**
```
frontend/
├── App.tsx            # Main React component
├── pages/             # Page components
├── components/        # Reusable components
├── package.json       # Dependencies & scripts
├── .env               # Environment variables
└── Dockerfile         # Container configuration
```

### Database

```bash
# Connect to database directly
docker-compose exec postgres-db psql -U admin_user -d financial_tracker

# View tables
\dt

# Exit
\q

# Backup database
docker-compose exec postgres-db pg_dump -U admin_user financial_tracker > backup.sql

# Restore database
docker-compose exec -T postgres-db psql -U admin_user financial_tracker < backup.sql
```

## 🛑 Stop Services

```bash
# Stop but keep containers
docker-compose stop

# Stop and remove containers
docker-compose down

# Remove volumes too (careful - deletes data!)
docker-compose down -v
```

## 🧹 Clean Up

```bash
# Remove stopped containers
docker container prune

# Remove unused images
docker image prune

# Remove unused volumes
docker volume prune

# Full cleanup (interactive)
docker system prune -a
```

## 📊 View Logs

```bash
# All services
docker-compose logs

# Specific service
docker-compose logs backend-api
docker-compose logs frontend-app
docker-compose logs postgres-db

# Follow logs (live)
docker-compose logs -f

# Last 100 lines
docker-compose logs --tail=100
```

## 🐛 Troubleshooting

### Port Already in Use

```bash
# On Linux/Mac, find process using port 80
lsof -i :80
# Kill process
kill -9 <PID>

# On Windows (PowerShell as Admin)
netstat -ano | findstr :80
taskkill /PID <PID> /F
```

### Database Connection Failed

```bash
# Check if database is running
docker-compose ps postgres-db

# View database logs
docker-compose logs postgres-db

# Recreate database
docker-compose down postgres-db
docker volume rm financial-dashboard_pgdata
docker-compose up -d postgres-db
```

### API Not Responding

```bash
# Check backend logs
docker-compose logs backend-api

# Verify environment variables
docker-compose exec backend-api env | grep DATABASE

# Test database connection from backend
docker-compose exec backend-api curl http://localhost:5000/health
```

### Frontend Build Issues

```bash
# Clear node_modules
docker-compose exec frontend-app rm -rf node_modules
docker-compose exec frontend-app npm install

# Rebuild frontend
docker-compose rebuild frontend-app
docker-compose up -d frontend-app
```

## 📚 Common Commands

```bash
# Build specific service
docker-compose build backend-api

# Rebuild and restart
docker-compose up -d --build backend-api

# View resource usage
docker stats

# Shell into container
docker-compose exec backend-api sh
docker-compose exec frontend-app sh
docker-compose exec postgres-db bash

# View Docker network
docker network ls
docker network inspect financial-dashboard_traefik_public
```

## 🔐 Security Checklist

Before Deploying to Production:

- [ ] Change all default passwords
- [ ] Generate new database password
- [ ] Rotate Google API credentials
- [ ] Update CORS settings if needed
- [ ] Enable HTTPS/TLS
- [ ] Set NODE_ENV to production
- [ ] Review environment variables
- [ ] Backup sensitive files
- [ ] Set up monitoring/logging
- [ ] Document access controls

## 📝 Git Workflow

```bash
# Check status
git status

# Add changes
git add .

# Commit
git commit -m "feat: description of changes"

# Push
git push origin main

# Pull latest
git pull origin main

# Create feature branch
git checkout -b feature/your-feature-name
```

### Protected Paths (automatically ignored)

These files are in `.gitignore` and will never be committed:
- `.env` files
- `google-credentials.json`
- `node_modules/`
- `dist/`
- `*.log`

## 🆘 Getting Help

1. **Check Logs**: `docker-compose logs -f`
2. **Review README.md** for overview
3. **Check DEPLOYMENT.md** for production issues
4. **Search existing issues** in GitHub
5. **Create new issue** with:
   - Error message
   - Steps to reproduce
   - Output of `docker-compose ps`
   - Relevant logs

## 📞 Support

For issues:
- Open a GitHub issue with detailed information
- Include output from health-check script
- Share relevant logs (remove sensitive data)

---

**Last Updated**: 2024
**Maintained by**: Development Team
