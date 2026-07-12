# 📊 Google Sheets API Credentials Setup Guide

Complete step-by-step guide to generate Google credentials for your Financial Dashboard.

---

## 🚀 Quick Summary

**6 Easy Steps:**
1. Create Google Cloud Project
2. Enable Google Sheets API
3. Create Service Account
4. Download JSON credentials
5. Place in `.local/` directory
6. Update `backend/.env` with SPREADSHEET_ID

**Time Required:** ~15-20 minutes

---

## ✅ Step-by-Step Instructions

### STEP 1: Create a Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Sign in with your Google account (create one if needed)
3. Click the **Project dropdown** at the top
4. Click **"NEW PROJECT"**
5. Enter project name: **"Financial Dashboard"** (or any name)
6. Click **"CREATE"**
7. Wait 1-2 minutes for project to be created
8. Switch to the new project from the dropdown

✅ **Result:** You now have a Google Cloud project

---

### STEP 2: Enable Google Sheets API

1. In Google Cloud Console, search for **"Sheets API"** (use search bar)
2. Click on **"Google Sheets API"**
3. Click **"ENABLE"** button
4. Wait for it to complete
5. Verify message says "API enabled"

✅ **Result:** Google Sheets API is enabled for your project

---

### STEP 3: Create a Service Account

1. In Google Cloud Console, click menu icon (≡) **top left**
2. Go to **"APIs & Services"** → **"Service Accounts"**
   - OR search for "Service Accounts"
3. Click **"CREATE SERVICE ACCOUNT"**
4. Fill in the form:
   - Service account name: `financial-dashboard`
   - Description: `Service account for Financial Dashboard`
5. Click **"CREATE AND CONTINUE"**
6. Skip permissions (click **"CONTINUE"**)
7. On the final screen, skip the last section
8. Click **"DONE"**

✅ **Result:** Service account created

---

### STEP 4: Create and Download JSON Key

1. Go back to [Service Accounts](https://console.cloud.google.com/iam-admin/serviceaccounts)
2. Click on your **"financial-dashboard"** service account
3. Go to the **"KEYS"** tab
4. Click **"ADD KEY"** → **"Create new key"**
5. Select format: **"JSON"**
6. Click **"CREATE"**
7. ⚠️ **JSON file will download automatically!**
   - Save it somewhere safe (e.g., Downloads folder)
   - DO NOT share this file!

✅ **Result:** You have the credentials JSON file

---

### STEP 5: Place Credentials in Your Project

#### Windows (PowerShell)

```powershell
# Navigate to project directory
cd d:\VSS\financial-dashboard

# Create git-ignored directory
mkdir -Force .local

# Copy credentials (from Downloads)
Copy-Item "$env:USERPROFILE\Downloads\*.json" .\.local\google-credentials.json
```

#### Linux/Mac (Bash)

```bash
# Navigate to project directory
cd ~/financial-dashboard

# Create git-ignored directory
mkdir -p .local

# Copy credentials (from Downloads)
cp ~/Downloads/*.json .local/google-credentials.json
```

✅ **Result:** Credentials are in `.local/` (git-ignored)

---

### STEP 6: Share Your Google Sheet with Service Account

1. **Get service account email:**
   - Open `.local/google-credentials.json` with text editor
   - Find the line: `"client_email": "..."`
   - Copy the entire email address
   - Example: `financial-dashboard@your-project.iam.gserviceaccount.com`

2. **Share your Google Sheet:**
   - Open your Google Sheets file
   - Click **"Share"** button (top right)
   - Paste the service account email
   - Set permission to **"Editor"**
   - Uncheck **"Notify people"** (it's a service account)
   - Click **"Share"**

✅ **Result:** Sheet is accessible to your application

---

### STEP 7: Update Application Configuration

1. **Get your SPREADSHEET_ID:**
   - Open your Google Sheet in browser
   - Look at URL: `https://docs.google.com/spreadsheets/d/[SPREADSHEET_ID]/edit`
   - Copy the long ID between `/d/` and `/edit`

2. **Update `backend/.env`:**
   ```
   SPREADSHEET_ID=YOUR_SHEET_ID_HERE
   GOOGLE_CREDENTIALS_PATH=/app/google-credentials.json
   ```

3. **Verify the path:**
   - `GOOGLE_CREDENTIALS_PATH=/app/google-credentials.json` (inside Docker)
   - Your `.local/google-credentials.json` gets mounted here via `compose.yaml`

✅ **Result:** Application is configured to use your sheet

---

## 📋 Complete Checklist

### Google Cloud Setup
- [ ] Created Google Cloud project
- [ ] Enabled Google Sheets API
- [ ] Created Service Account
- [ ] Downloaded JSON credentials

### Local Project Setup
- [ ] Created `.local/` directory
- [ ] Moved `google-credentials.json` to `.local/`
- [ ] Verified `.local/` is in `.gitignore`

### Google Sheet Sharing
- [ ] Copied service account email
- [ ] Shared Google Sheet with service account
- [ ] Set permission to "Editor"

### Application Configuration
- [ ] Updated `backend/.env` with SPREADSHEET_ID
- [ ] Verified `GOOGLE_CREDENTIALS_PATH`
- [ ] Credentials file is not in git

---

## 🧪 Verify Setup Works

### 1. Check Credentials File Exists

**PowerShell:**
```powershell
Test-Path .\.local\google-credentials.json
```

**Bash:**
```bash
test -f ./.local/google-credentials.json && echo "✅ File exists"
```

### 2. Verify Not in Git

```bash
git status | grep credentials
# Should show nothing
```

### 3. Start Services

```bash
docker-compose build
docker-compose up -d
```

### 4. Check Backend Logs

```bash
docker-compose logs backend
# Look for successful connection messages
```

### 5. Test API Endpoint

```bash
curl http://localhost/api/financial/getSummary
# Should return data from your sheet
```

### 6. Open Dashboard

```
http://localhost
```

✅ **If all tests pass, credentials are working!**

---

## 🔍 Troubleshooting

### Issue: "Cannot find Service Accounts page"
**Solution:**
1. Click menu icon (≡) top left
2. Click "APIs & Services"
3. Select "Service Accounts"

### Issue: "JSON file didn't download"
**Solution:**
1. Try again: Service Account → Actions → Create Key → JSON
2. Check browser's download folder
3. Look for file: `project-name-xxxxx.json`

### Issue: "Permission denied when accessing sheet"
**Solution:**
1. Verify service account email was copied correctly
2. Open your sheet and check sharing settings
3. Confirm "Editor" permission is granted
4. Wait a few minutes for permissions to propagate

### Issue: "Backend can't find credentials"
**Solution:**
1. Verify `.local/google-credentials.json` exists: `ls -la .local/`
2. Check `GOOGLE_CREDENTIALS_PATH` in `backend/.env`
3. Verify mount in `compose.yaml`
4. Restart: `docker-compose restart backend-app`

### Issue: "API returns 500 error"
**Solution:**
1. Check backend logs: `docker-compose logs backend`
2. Verify Google credentials file exists and readable
3. Check environment variables are set
4. Verify SPREADSHEET_ID is correct in .env

### Issue: "Frontend shows blank page"
**Solution:**
1. Press F12 in browser, check console for errors
2. Check frontend logs: `docker-compose logs frontend`
3. Rebuild frontend: `docker-compose rebuild frontend-app`

---

## 🔐 Security Best Practices

### ✅ DO:
- Keep credentials in `.local/` (git-ignored directory)
- Use strong, unique credentials
- Use different service account for production
- Rotate credentials every 6 months
- Share only the service account email (not the whole JSON)

### ❌ DON'T:
- Commit JSON file to GitHub
- Share credentials with anyone
- Post credentials in chat or email
- Use same credentials for multiple projects
- Grant more permissions than needed

---

## 📁 Directory Structure

After setup, your project should look like:

```
financial-dashboard/
├── .local/
│   └── google-credentials.json          ← ⭐ Your credentials (KEEP SECRET!)
│
├── backend/
│   ├── .env                             ← Has SPREADSHEET_ID
│   └── server.js
│
├── compose.yaml                         ← Mounts .local/ volume
│
├── .gitignore                           ← Prevents commits of .local/
│
└── ... (other files)
```

---

## 📖 What's in the JSON File

The downloaded file contains:

```json
{
  "type": "service_account",
  "project_id": "your-project-12345",
  "private_key_id": "...",
  "private_key": "-----BEGIN PRIVATE KEY-----...",
  "client_email": "financial-dashboard@your-project.iam.gserviceaccount.com",
  "client_id": "...",
  "auth_uri": "https://accounts.google.com/o/oauth2/auth",
  "token_uri": "https://oauth2.googleapis.com/token",
  ...
}
```

⚠️ **IMPORTANT:**
- This file is sensitive - never share or commit it
- Only the `client_email` needs to be shared with others
- Keep it in `.local/` which is git-ignored

---

## 🔗 Quick Reference URLs

| Purpose | URL |
|---------|-----|
| Google Cloud Console | https://console.cloud.google.com/ |
| Enable Sheets API | https://console.cloud.google.com/apis/library/sheets.googleapis.com |
| Service Accounts | https://console.cloud.google.com/iam-admin/serviceaccounts |
| Google Sheets API Docs | https://developers.google.com/sheets/api |
| Google Cloud Docs | https://cloud.google.com/docs |

---

## 📊 Expected Google Sheet Structure

Your Google Sheet should have tabs (sheets) like:

### Statements Tab
| Bank | CardNumber | Balance | Date | Description |
|------|-----------|---------|------|-------------|
| Bank A | 1234 | $5,000 | 2024-07-01 | Credit Card |
| Bank B | 5678 | $3,000 | 2024-07-01 | Credit Card |

### Summary Tab
| Metric | Value |
|--------|-------|
| Total Balance | $8,000 |
| Cards Active | 2 |

### Paid Status Tab
| CardNumber | Year | Month | IsPaid |
|-----------|------|-------|--------|
| 1234 | 2024 | 7 | TRUE |
| 5678 | 2024 | 7 | FALSE |

---

## ⏱️ Timeline

- **Create Project:** 2-3 minutes
- **Enable API:** 1-2 minutes
- **Create Service Account:** 2-3 minutes
- **Download Credentials:** 1 minute
- **Place in Project:** 2-3 minutes
- **Share Google Sheet:** 3-5 minutes
- **Test & Verify:** 5-10 minutes

**Total Time:** ~15-25 minutes

---

## ✨ Next Steps After Setup

1. ✅ Verify credentials work (test section above)
2. Run local tests: `.\test-local.ps1` or `./test-local.sh`
3. Check dashboard loads with data
4. Review LOCAL_TESTING.md for full testing guide
5. Deploy to VPS when ready (see DEPLOYMENT.md)

---

## 📞 Need Help?

- **Local Testing Issues?** → See `LOCAL_TESTING.md`
- **Production Deployment?** → See `DEPLOYMENT.md`
- **Security Questions?** → See `SECURITY.md`
- **General Overview?** → See `README.md`
- **Quick Commands?** → See `QUICK_REFERENCE.md`

---

## 🎉 You're All Set!

Once complete, your Financial Dashboard will:
- ✅ Read data directly from your Google Sheet
- ✅ Display it in the web dashboard
- ✅ Update automatically when sheet changes
- ✅ Run securely with git-ignored credentials

**Happy dashboard-ing!** 📊
