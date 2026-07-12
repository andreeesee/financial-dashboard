# Quick Reference Card

## 🚀 Common Commands

### Setup & Start
```bash
# Initial setup
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
mkdir -p .local
# Copy credentials: cp ~/path/to/credentials.json .local/

# Build images (first time)
docker-compose build

# Start services
docker-compose up -d

# Verify setup
./health-check.sh              # Linux/Mac
.\health-check.ps1             # Windows PowerShell
```

### Stop & Clean
```bash
# Stop services (keep containers)
docker-compose stop

# Stop and remove containers
docker-compose down

# Remove volumes too (deletes data!)
docker-compose down -v

# Clean up unused resources
docker system prune -a
```

### Development

#### Backend
```bash
cd backend
npm install                     # Install deps
npm run dev                     # Run with auto-reload
npm run lint                    # Check code
npm run test                    # Run tests
```

#### Frontend
```bash
cd frontend
npm install                     # Install deps
npm run dev                     # Dev server
npm run build                   # Production build
npm run preview                 # Preview build
```

#### Database
```bash
# Connect to database
docker-compose exec postgres-db psql -U admin_user -d financial_tracker

# Backup
docker-compose exec postgres-db pg_dump -U admin_user financial_tracker > backup.sql

# Restore
docker-compose exec -T postgres-db psql -U admin_user financial_tracker < backup.sql
```

### Debugging

#### View Logs
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend-api
docker-compose logs -f frontend-app
docker-compose logs -f postgres-db

# Last 100 lines
docker-compose logs --tail=100 backend-api
```

#### Enter Container
```bash
docker-compose exec backend-api sh
docker-compose exec frontend-app sh
docker-compose exec postgres-db bash
```

#### Test API
```bash
# Health check
curl http://localhost:5000/health

# Get summary
curl http://localhost/api/financial/getSummary

# Get statements
curl http://localhost/api/financial/getStatements

# Get balance by bank
curl http://localhost/api/financial/getBalanceByBank

# Get paid status
curl "http://localhost/api/financial/getPaidStatus?year=2024&month=1"
```

### Monitoring

#### Container Status
```bash
# List all containers
docker ps

# Resource usage
docker stats

# Inspect container
docker inspect <container_id>
```

#### Database Status
```bash
docker-compose exec postgres-db pg_isready -U admin_user
docker-compose exec postgres-db psql -U admin_user -c "SELECT version();"
```

### Configuration

#### Update Environment Variables
```bash
# Edit .env file
nano .env          # Linux/Mac
notepad .env       # Windows

# Apply changes
docker-compose restart backend-api
docker-compose restart frontend-app
```

#### Update Database Password
```bash
# 1. Generate new password
NEW_PASS=$(openssl rand -base64 32)

# 2. Update .env
nano .env

# 3. Update in database
docker-compose exec postgres-db psql -U admin_user -c "ALTER USER admin_user WITH PASSWORD '$NEW_PASS';"

# 4. Restart services
docker-compose restart backend-api
```

### Deployment (VPS)

#### Setup Traefik
```bash
cd ~/apps/financial-dashboard/traefik
docker-compose up -d
```

#### Setup Authelia
```bash
cd ~/apps/financial-dashboard/authelia
docker-compose up -d
```

#### Deploy App
```bash
cd ~/apps/financial-dashboard/app
docker-compose build
docker-compose up -d
```

## 📊 Directory Structure

```
financial-dashboard/
├── README.md                  # Overview
├── DEPLOYMENT.md              # Production guide
├── DEVELOPER_SETUP.md         # Dev setup
├── SECURITY.md                # Security guide
├── REVIEW_SUMMARY.md          # Changes made
├── compose.yaml               # Docker Compose config
├── .env.example               # Env template
├── .env                       # Environment (git-ignored)
├── .gitignore                 # Git rules
├── .dockerignore              # Docker build rules
├── health-check.sh            # Bash health check
├── health-check.ps1           # PowerShell health check
│
├── backend/
│   ├── Dockerfile             # Backend container
│   ├── server.js              # Express app
│   ├── package.json           # Backend deps
│   ├── .env.example           # Backend env template
│   ├── .env                   # Backend env (git-ignored)
│   └── financial/             # Old TypeScript files (reference)
│
├── frontend/
│   ├── Dockerfile             # Frontend container
│   ├── App.tsx                # React app
│   ├── package.json           # Frontend deps
│   ├── .env.example           # Frontend env template
│   ├── .env                   # Frontend env (git-ignored)
│   ├── pages/                 # Page components
│   └── components/            # Reusable components
│
├── postgres-init/
│   └── init.sql               # Database schema
│
└── .local/
    └── google-credentials.json # Credentials (git-ignored)
```

## 🔐 Environment Variables

### Root (.env)
```env
POSTGRES_PASSWORD=<secure_password>
PORT=5000
NODE_ENV=production
VITE_API_URL=/api
DOMAIN=myfinance.duckdns.org
GOOGLE_CREDENTIALS_PATH=./.local/google-credentials.json
```

### Backend (.env)
```env
PORT=5000
DATABASE_URL=postgresql://admin_user:password@postgres-db:5432/financial_tracker
GOOGLE_APPLICATION_CREDENTIALS=/app/google-credentials.json
NODE_ENV=production
SPREADSHEET_ID=<your_sheet_id>
SHEET_NAME=Tracker
```

### Frontend (.env)
```env
VITE_API_URL=/api
VITE_ENV=production
```

## 🔗 URLs (Local)

| Service | URL |
|---------|-----|
| Frontend | http://localhost |
| API | http://localhost/api |
| Health | http://localhost/health |
| Traefik Dashboard | http://your-vps-ip:8080 |

## 📞 Troubleshooting Quick Fixes

| Problem | Solution |
|---------|----------|
| Port 80 in use | `docker ps` then `docker stop <id>` |
| DB connection error | `docker-compose restart postgres-db` |
| API not responding | `docker-compose logs backend-api` |
| Frontend won't build | `docker-compose rebuild frontend-app` |
| Credentials file missing | `mkdir -p .local && cp credentials.json .local/` |
| Health check fails | Run `docker-compose logs` and check errors |

## 🆘 Support Resources

- README.md - Project overview
- DEPLOYMENT.md - Production setup
- DEVELOPER_SETUP.md - Dev guide
- SECURITY.md - Security guidelines
- REVIEW_SUMMARY.md - Changes made

## ✅ Pre-Deployment Checklist

- [ ] `.env` files created and filled
- [ ] Google credentials in `.local/`
- [ ] `docker-compose up` works locally
- [ ] Health checks pass
- [ ] API endpoints respond
- [ ] Database backups working
- [ ] Traefik configured
- [ ] Authelia configured
- [ ] DuckDNS domain pointing to VPS
- [ ] SSL certificate generating
- [ ] Firewall rules applied
- [ ] Monitoring enabled

---

**Last Updated**: 2024
