# Production Deployment Guide

This guide covers deploying the Financial Dashboard to Oracle Free Tier VPS with Traefik, Authelia, and DuckDNS.

## 📋 Prerequisites

- Oracle Free Tier VM (Ubuntu 22.04 LTS recommended)
- Domain from DuckDNS
- SSH access to your VPS
- Docker & Docker Compose installed on VPS

## 🔧 Step 1: Initial VPS Setup

### Install Docker & Docker Compose

```bash
# Update system
sudo apt-get update
sudo apt-get upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Add current user to docker group
sudo usermod -aG docker $USER
newgrp docker

# Verify installation
docker --version
docker-compose --version
```

### Create Project Directory

```bash
# Create project structure
mkdir -p ~/apps/financial-dashboard/{traefik,authelia,app}
cd ~/apps/financial-dashboard

# Clone or upload your project
git clone <your-repo> app
# OR upload via SCP: scp -r . user@vps:/home/user/apps/financial-dashboard/
```

## 🌐 Step 2: DuckDNS Setup

### Get DuckDNS Token

1. Go to https://www.duckdns.org
2. Sign up or login
3. Create a subdomain (e.g., `myfinance.duckdns.org`)
4. Get your token

### Update DNS Locally

```bash
# On your VPS, test DNS resolution
nslookup myfinance.duckdns.org

# Keep DuckDNS updated with your IP (add to crontab)
echo "*/5 * * * * curl 'https://www.duckdns.org/update?domains=myfinance&token=YOUR_TOKEN&ip='" | crontab -
```

## 🔒 Step 3: Traefik Setup

Create `traefik/docker-compose.yaml`:

```yaml
version: '3.8'

services:
  traefik:
    image: traefik:v3.0
    container_name: traefik
    restart: always
    command:
      - "--api.insecure=true"
      - "--api.dashboard=true"
      - "--providers.docker=true"
      - "--providers.docker.exposedbydefault=false"
      - "--providers.file.filename=/traefik/traefik_config.yaml"
      - "--entrypoints.web.address=:80"
      - "--entrypoints.websecure.address=:443"
      - "--certificatesresolvers.letsencrypt.acme.email=your-email@example.com"
      - "--certificatesresolvers.letsencrypt.acme.storage=/traefik/acme.json"
      - "--certificatesresolvers.letsencrypt.acme.httpchallenge=true"
      - "--certificatesresolvers.letsencrypt.acme.httpchallenge.entrypoint=web"
    ports:
      - "80:80"
      - "443:443"
      - "8080:8080"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
      - ./traefik_config.yaml:/traefik/traefik_config.yaml:ro
      - ./acme.json:/traefik/acme.json
    networks:
      - traefik_public

networks:
  traefik_public:
    driver: bridge
```

Create `traefik/traefik_config.yaml`:

```yaml
http:
  middlewares:
    authelia:
      forwardAuth:
        address: http://authelia:9091/api/verify?rd=https://myfinance.duckdns.org/auth/
        trustForwardHeader: true
        authResponseHeaders:
          - Remote-User
          - Remote-Name
          - Remote-Groups
          - Authorization

  routers:
    redirect:
      rule: "HostRegexp(`{host:.*}`)"
      entrypoints: web
      middlewares:
        - redirect-to-https

  middlewares:
    redirect-to-https:
      redirectScheme:
        scheme: https
        permanent: true

entryPoints:
  web:
    http:
      redirections:
        entrypoint:
          scheme: https

providers:
  docker:
    endpoint: unix:///var/run/docker.sock
    exposedByDefault: false
```

Start Traefik:

```bash
cd ~/apps/financial-dashboard/traefik
docker-compose up -d

# View dashboard at http://your-vps-ip:8080
```

## 🔐 Step 4: Authelia Setup

Create `authelia/configuration.yaml`:

```yaml
default_redirection_url: https://myfinance.duckdns.org
server:
  host: 0.0.0.0
  port: 9091
log:
  level: debug

totp:
  issuer: Financial Dashboard

webauthn:
  disable: false

session:
  secret: your-random-secret-here-min-32-chars
  domain: myfinance.duckdns.org
  cookies:
    - name: authelia_session
      domain: myfinance.duckdns.org
      authelia_url: https://myfinance.duckdns.org

regulation:
  max_retries: 3
  find_time: 10m
  ban_time: 15m

storage:
  local:
    path: /data/db.sqlite3

notifier:
  disable: true

authentication_backend:
  password_reset:
    disable: true
  refresh_interval: 1m
  file:
    path: /config/users_database.yml
    password:
      algorithm: argon2
      iterations: 1
      salt_length: 16
      parallelism: 8
      memory: 64
      key_length: 32
```

Create `authelia/users_database.yml`:

```yaml
users:
  username:
    displayname: "Display Name"
    password: "$argon2id$v=19$m=65540,t=3,p=4$YOUR_HASH_HERE"
    email: your-email@example.com
    groups:
      - admin
```

Generate password hash:

```bash
# Use Authelia's built-in tool
docker run -it authelia/authelia:latest authelia crypto hash generate argon2 --password "your-password"
```

Create `authelia/docker-compose.yaml`:

```yaml
version: '3.8'

services:
  authelia:
    image: authelia/authelia:latest
    container_name: authelia
    restart: always
    volumes:
      - ./configuration.yaml:/config/configuration.yaml:ro
      - ./users_database.yml:/config/users_database.yml:ro
      - ./data:/data
    environment:
      - TZ=UTC
    networks:
      - traefik_public
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.authelia.rule=Host(`myfinance.duckdns.org`) && PathPrefix(`/auth`)"
      - "traefik.http.routers.authelia.entrypoints=websecure"
      - "traefik.http.routers.authelia.tls=true"
      - "traefik.http.services.authelia.loadbalancer.server.port=9091"

networks:
  traefik_public:
    external: true
```

Start Authelia:

```bash
cd ~/apps/financial-dashboard/authelia
mkdir -p data
docker-compose up -d
```

## 🚀 Step 5: Deploy Financial Dashboard

Create `app/.env` for production:

```env
POSTGRES_PASSWORD=your_very_secure_password
PORT=5000
NODE_ENV=production
VITE_API_URL=/api
DOMAIN=myfinance.duckdns.org
GOOGLE_CREDENTIALS_PATH=./.local/google-credentials.json
```

Copy Google credentials:

```bash
cd ~/apps/financial-dashboard/app
mkdir -p .local
# Copy your credentials file
scp /path/to/credentials.json user@vps:/home/user/apps/financial-dashboard/app/.local/
```

Start the application:

```bash
cd ~/apps/financial-dashboard/app

# Build images
docker-compose build

# Start services
docker-compose up -d

# View logs
docker-compose logs -f
```

## 🌐 Step 6: Configure Networking

### Enable Firewall Rules (if applicable)

```bash
# For UFW (Ubuntu Firewall)
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable
```

### Update Oracle Cloud Security List

If using Oracle Cloud, add ingress rules:
- Port 80 (HTTP)
- Port 443 (HTTPS)
- Port 22 (SSH) - restrict to your IP

## ✅ Step 7: Verification

```bash
# Test HTTPS connection
curl -I https://myfinance.duckdns.org

# Check Docker containers
docker ps

# View Traefik dashboard
# https://myfinance.duckdns.org:8080

# Access application
# https://myfinance.duckdns.org (should redirect to auth)
```

## 📊 Monitoring

### Check Service Status

```bash
# All services across all projects
docker ps

# Individual service logs
docker-compose -f traefik/docker-compose.yaml logs
docker-compose -f authelia/docker-compose.yaml logs
docker-compose -f app/docker-compose.yaml logs
```

### Disk Space

```bash
# Check space
df -h

# Clean up old images
docker image prune -a
```

## 🔄 Updates & Maintenance

### Update Application Code

```bash
cd ~/apps/financial-dashboard/app

# Pull latest changes
git pull

# Rebuild and restart
docker-compose up -d --build
```

### Backup Database

```bash
# Backup PostgreSQL
docker-compose exec postgres-db pg_dump -U admin_user financial_tracker > backup.sql

# Restore from backup
docker-compose exec -T postgres-db psql -U admin_user financial_tracker < backup.sql
```

### SSL Certificate Renewal

Traefik/Let's Encrypt handles this automatically. Monitor:

```bash
# Check ACME status
docker logs traefik | grep certificate
```

## 🆘 Troubleshooting

### Domain not resolving

```bash
# Verify DuckDNS
nslookup myfinance.duckdns.org

# Check cron job
crontab -l
```

### Certificate issues

```bash
# View Traefik logs
docker logs traefik | grep -i certificate

# Remove acme.json and regenerate
rm traefik/acme.json
docker restart traefik
```

### Authentication not working

```bash
# Check Authelia logs
docker logs authelia

# Verify configuration
docker exec authelia cat /config/configuration.yaml
```

### Backend API not responding

```bash
# Check logs
docker-compose -f app/docker-compose.yaml logs backend-api

# Test health endpoint
curl http://localhost:5000/health
```

## 📚 Additional Resources

- [Traefik Documentation](https://doc.traefik.io/)
- [Authelia Documentation](https://www.authelia.com/)
- [DuckDNS Documentation](https://www.duckdns.org/faqs.jsp)
- [Docker Documentation](https://docs.docker.com/)
- [Oracle Always Free Documentation](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier.htm)

---

**Last Updated**: 2024
**Deployment Type**: Oracle Free Tier + Traefik + Authelia + DuckDNS
