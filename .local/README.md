# 🔐 .local/ - Security & Credentials Directory

**⚠️ IMPORTANT: This directory is git-ignored. Never commit files here to GitHub!**

This directory is for storing sensitive files that should NOT be in version control:
- Google API credentials
- Private keys
- Certificates
- Other secrets

---

## 📁 Directory Structure

```
.local/
├── README.md                      (This file)
├── google-credentials.json        ← Place your Google credentials here
├── .gitignore                     ← Ensures everything is ignored
└── (other sensitive files as needed)
```

---

## 📝 What Goes Here?

### ✅ Store Here:
- `google-credentials.json` - Google Sheets API credentials
- Private keys (`.key`, `.pem`)
- SSL certificates (`.crt`, `.pfx`)
- API keys
- Database credentials
- Any sensitive configuration files

### ❌ Do NOT Store Here:
- Public documentation
- Configuration examples (.env.example is fine, not actual .env)
- Source code
- Build artifacts
- Dependencies (node_modules, etc.)

---

## 🚀 How to Set Up

### Step 1: Generate Google Credentials

1. Follow the guide: `GOOGLE_SHEETS_SETUP.md` in project root
2. Download the JSON file from Google Cloud
3. Place it in this directory as `google-credentials.json`

### Step 2: Verify the File

```powershell
# Check the file exists
Test-Path .\google-credentials.json

# View file size (should be ~1-2 KB)
Get-Item .\google-credentials.json | Select-Object Length

# Check content (should be valid JSON)
Get-Content .\google-credentials.json | ConvertFrom-Json
```

### Step 3: Update Backend Configuration

Edit `backend/.env`:
```env
GOOGLE_CREDENTIALS_PATH=/app/google-credentials.json
SPREADSHEET_ID=YOUR_SHEET_ID
```

The path `/app/google-credentials.json` is correct because:
- Your local file: `.local/google-credentials.json`
- Gets mounted in Docker at: `/app/google-credentials.json`
- Configured in `compose.yaml`

---

## 🔐 Security Guidelines

### ✅ DO:
- Keep files here local only
- Never commit to git
- Never share JSON files
- Only share `client_email` from credentials
- Use strong, unique credentials
- Rotate credentials every 6 months

### ❌ DON'T:
- Commit to GitHub
- Share with others
- Post online or in chat
- Use same credentials across projects
- Store backups of credentials in git
- Put credentials in .env files that might get committed

---

## 📋 File Format Reference

### google-credentials.json

Downloaded file should look like this:

```json
{
  "type": "service_account",
  "project_id": "your-project-12345",
  "private_key_id": "key-id-string",
  "private_key": "-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n",
  "client_email": "financial-dashboard@your-project.iam.gserviceaccount.com",
  "client_id": "123456789",
  "auth_uri": "https://accounts.google.com/o/oauth2/auth",
  "token_uri": "https://oauth2.googleapis.com/token",
  "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
  "client_x509_cert_url": "https://www.googleapis.com/robot/v1/metadata/..."
}
```

**Key fields you'll need:**
- `client_email` → Share with Google Sheet
- `private_key` → Used by application (keep secret!)
- Full JSON file → Must be kept in `.local/`

---

## ✅ Verification Checklist

After placing credentials:

- [ ] `google-credentials.json` exists in `.local/`
- [ ] File is NOT in git: `git status | grep credentials` (shows nothing)
- [ ] `backend/.env` has `GOOGLE_CREDENTIALS_PATH` set
- [ ] `backend/.env` has `SPREADSHEET_ID` set
- [ ] File is readable: `Get-Content .local/google-credentials.json | ConvertFrom-Json`
- [ ] Docker can access it: `docker-compose up -d` and check logs

---

## 🧪 Testing

### Verify Credentials Work

```powershell
# Check the file
Test-Path .\.local\google-credentials.json

# Start services
docker-compose build
docker-compose up -d

# Check backend can read credentials
docker-compose logs backend | grep -i "credential\|connect"

# Test API
curl http://localhost/api/financial/getSummary
# Should return data from your Google Sheet
```

---

## 🐛 Troubleshooting

### File Not Found Error
```
Error: Cannot find credentials
```
**Fix:** Ensure `google-credentials.json` exists in `.local/`
```powershell
ls .local/
# Should show: google-credentials.json
```

### Permission Denied
```
Error: Permission denied reading credentials
```
**Fix:** Check file is readable
```powershell
Get-Item .local/google-credentials.json | Select-Object Attributes
# Should show: Archive (not Hidden or System)
```

### File Getting Committed to Git
```
fatal: you need to solve this by aborting or merging
```
**Fix:** Ensure `.gitignore` has `.local/` rule
```powershell
# Undo any accidental commits
git rm --cached .local/
git commit --amend --no-edit
```

### Docker Can't Find File
```
Error: File not found at /app/google-credentials.json
```
**Fix:** Verify `compose.yaml` has correct volume mount
```yaml
volumes:
  - ./.local:/app  # This mounts .local to /app in container
```

---

## 🔄 Rotation Schedule

Google recommends rotating credentials every 6 months:

1. **Month 1-6:** Use existing credentials
2. **Month 6:** Generate new credentials from Google Cloud
3. **Month 6:** Test with new credentials locally
4. **Month 6:** Replace credentials in `.local/`
5. **Month 6:** Delete old credentials from Google Cloud
6. **Repeat cycle**

---

## 📚 Related Documentation

- **Setup Guide:** `GOOGLE_SHEETS_SETUP.md`
- **Security Guide:** `SECURITY.md`
- **Local Testing:** `LOCAL_TESTING.md`
- **Main README:** `README.md`

---

## 🚀 Quick Start

```powershell
# 1. Follow GOOGLE_SHEETS_SETUP.md to generate credentials

# 2. Place JSON file here
Copy-Item "C:\Users\YourName\Downloads\project-xxx.json" `
  .\.local\google-credentials.json

# 3. Update backend/.env with SPREADSHEET_ID

# 4. Test
docker-compose build
docker-compose up -d
.\test-local.ps1
```

---

## ⚠️ Remember

This directory is **NOT** synchronized to GitHub because it's in `.gitignore`.

**You must manually maintain credentials locally:**
- Generate them from Google Cloud
- Place in `.local/` on each machine
- Keep them safe and secure
- Never share the files (only share the `client_email`)

**For production deployment:**
- Create separate credentials for production
- Store in secure vault (AWS Secrets Manager, HashiCorp Vault, etc.)
- Update `.local/` only on production server
- Use different credentials than local development

---

## 🎉 Ready!

Once credentials are in `.local/`:
1. Your dashboard can access Google Sheets
2. Tests will pass
3. Ready for local testing
4. Ready for VPS deployment

See `LOCAL_TESTING.md` to run tests!
