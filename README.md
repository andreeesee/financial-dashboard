# Financial Dashboard

A full-stack financial tracking dashboard with React frontend, Express backend, and PostgreSQL database. Ready for local development and production deployment with Docker, Traefik, Authelia, and DuckDNS.

## 📋 Project Structure

```
financial-dashboard/
├── backend/              # Express API server
│   ├── Dockerfile       # Multi-stage build
│   ├── package.json     # Dependencies & scripts
│   ├── server.js        # Main server
│   ├── .env             # Environment variables (git-ignored)
│   └── .env.example     # Template for .env
├── frontend/            # React + Vite application
│   ├── Dockerfile       # Multi-stage build with Nginx
│   ├── package.json     # Dependencies & scripts
│   ├── App.tsx          # Main React component
│   ├── .env             # Environment variables (git-ignored)
│   └── .env.example     # Template for .env
├── postgres-init/       # Database initialization scripts
│   └── init.sql         # Schema and initial data
├── compose.yaml         # Docker Compose configuration
├── .env.example         # Root environment template
└── .gitignore          # Git ignore rules
```

## 🚀 Quick Start (Local Development)

### Prerequisites
- Docker & Docker Compose
- Node.js 20+
- Google Sheets API credentials

### 1. Setup Environment Variables

```bash
# Copy templates
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Edit `.env` with your configuration:
```env
POSTGRES_PASSWORD=your_secure_password
DOMAIN=localhost
GOOGLE_CREDENTIALS_PATH=./.local/google-credentials.json
```

### 2. Add Google Credentials

```bash
# Create directory
mkdir -p .local

# Copy your Google Sheets API credentials
cp /path/to/your/credentials.json .local/google-credentials.json
```

### 3. Start Services

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f backend
docker-compose logs -f frontend
docker-compose logs -f postgres-db
```

### 4. Access the Application

- **Frontend**: http://localhost
- **Backend API**: http://localhost/api
- **Health Check**: http://localhost/health

### 5. Verify Services

```bash
# Check running containers
docker-compose ps

# Test API
curl http://localhost/api/financial/getSummary

# View database
docker-compose exec postgres-db psql -U admin_user -d financial_tracker
```

## 🛑 Stop Services

```bash
docker-compose down          # Stop and remove containers
docker-compose down -v       # Also remove volumes (careful!)
```

## 🔧 Development

### Backend Development

```bash
cd backend

# Install dependencies
npm install

# Run in development mode (with auto-reload)
npm run dev

# Run tests
npm run test

# Lint code
npm run lint
```

### Frontend Development

```bash
cd frontend

# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## 📦 Production Deployment (Oracle VPS)

See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed instructions on:
- Setting up Traefik
- Configuring Authelia
- DuckDNS integration
- SSL/TLS certificates
- Production environment variables

## 🔐 Security Features

- **Database Isolation**: PostgreSQL only accessible within internal network
- **Authelia Integration**: Frontend protected with authentication
- **Environment Variables**: Secrets managed via `.env` (git-ignored)
- **SSL/TLS**: Traefik handles HTTPS
- **Graceful Shutdown**: Proper signal handling for data integrity

## 📊 API Endpoints

### Financial Data

- `GET /api/financial/getStatements` - List all financial statements
- `GET /api/financial/getBalanceByBank` - Get latest balance per bank/card
- `GET /api/financial/getBalanceTrend` - Get balance trend over time
- `GET /api/financial/getSummary` - Get summary statistics
- `GET /api/financial/getPaidStatus?year=2024&month=12` - Get paid status
- `POST /api/financial/togglePaidStatus` - Toggle payment status

### Health

- `GET /health` - Health check endpoint

## 🐛 Troubleshooting

### Database Connection Issues

```bash
# Check database logs
docker-compose logs postgres-db

# Connect to database
docker-compose exec postgres-db psql -U admin_user -d financial_tracker

# Verify connection from backend
docker-compose exec backend-api curl http://localhost:5000/health
```

### API Connection Issues

```bash
# Check backend logs
docker-compose logs backend-api

# Test API directly
curl http://localhost/api/financial/getSummary

# Check environment variables
docker-compose exec backend-api env | grep DATABASE
```

### Frontend Build Issues

```bash
# Clear node_modules and rebuild
docker-compose exec frontend-app npm clean-install
docker-compose rebuild frontend-app
```

## 📝 Configuration Reference

### Environment Variables

**Root `.env`:**
- `POSTGRES_PASSWORD` - Database password
- `PORT` - Backend port (default: 5000)
- `NODE_ENV` - Environment (development/production)
- `VITE_API_URL` - Frontend API URL (default: /api)
- `DOMAIN` - Domain for Traefik routing
- `GOOGLE_CREDENTIALS_PATH` - Path to Google credentials JSON

**Backend `.env`:**
- `DATABASE_URL` - PostgreSQL connection string
- `GOOGLE_APPLICATION_CREDENTIALS` - Path to Google credentials
- `SPREADSHEET_ID` - Google Sheets document ID
- `SHEET_NAME` - Sheet name in the document

**Frontend `.env`:**
- `VITE_API_URL` - API endpoint URL
- `VITE_ENV` - Environment (development/production)

## 🤝 Contributing

1. Create a branch for your feature
2. Make changes and test locally with `docker-compose up`
3. Ensure code quality with linting
4. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see LICENSE file for details.

## 🆘 Support

For issues and questions:
1. Check [DEPLOYMENT.md](./DEPLOYMENT.md) for deployment-specific issues
2. Review logs with `docker-compose logs <service>`
3. Check environment variables are correctly set

---

**Last Updated**: 2024
**Maintainer**: Your Organization
