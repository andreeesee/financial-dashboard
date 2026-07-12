# ✅ Google Sheets Setup Checklist

Quick reference checklist for setting up Google Sheets credentials.

---

## 🎯 Phase 1: Google Cloud Project (5 min)

```
[ ] Go to https://console.cloud.google.com/
[ ] Sign in with Google account
[ ] Click Project dropdown → NEW PROJECT
[ ] Enter name: "Financial Dashboard"
[ ] Click CREATE
[ ] Wait 1-2 minutes
[ ] Select project from dropdown
```

---

## 🔌 Phase 2: Enable API (3 min)

```
[ ] Search "Sheets API" in Google Cloud Console
[ ] Click "Google Sheets API"
[ ] Click "ENABLE"
[ ] Wait for completion
[ ] Verify message: "API enabled"
```

---

## 👤 Phase 3: Create Service Account (5 min)

```
[ ] Click menu (≡) → APIs & Services → Service Accounts
[ ] Click "CREATE SERVICE ACCOUNT"
[ ] Service account name: "financial-dashboard"
[ ] Description: "Service account for Financial Dashboard"
[ ] Click "CREATE AND CONTINUE"
[ ] Click "CONTINUE" (skip permissions)
[ ] Click "DONE"
```

---

## 🔑 Phase 4: Create JSON Key (3 min)

```
[ ] Go to https://console.cloud.google.com/iam-admin/serviceaccounts
[ ] Click "financial-dashboard" service account
[ ] Click "KEYS" tab
[ ] Click "ADD KEY" → "Create new key"
[ ] Select "JSON"
[ ] Click "CREATE"
[ ] ⚠️ JSON file downloads automatically
[ ] Save it safely (e.g., Downloads folder)
```

---

## 📁 Phase 5: Place Credentials in Project (5 min)

### Windows PowerShell:
```
[ ] Open PowerShell
[ ] cd d:\VSS\financial-dashboard
[ ] mkdir -Force .local
[ ] Copy-Item "$env:USERPROFILE\Downloads\*.json" .\.local\google-credentials.json
[ ] Verify: Test-Path .\.local\google-credentials.json
```

### Linux/Mac Bash:
```
[ ] Open terminal
[ ] cd ~/financial-dashboard
[ ] mkdir -p .local
[ ] cp ~/Downloads/*.json .local/google-credentials.json
[ ] Verify: ls -la .local/
```

---

## 🔗 Phase 6: Share Google Sheet (5 min)

```
[ ] Open .local/google-credentials.json in text editor
[ ] Find line: "client_email": "..."
[ ] Copy entire email address
[ ] Open your Google Sheet
[ ] Click "Share" button
[ ] Paste service account email
[ ] Select permission: "Editor"
[ ] Uncheck "Notify people"
[ ] Click "Share"
```

---

## ⚙️ Phase 7: Update Configuration (5 min)

```
[ ] Open backend/.env
[ ] Find SPREADSHEET_ID field
[ ] Go to your Google Sheet
[ ] Copy ID from URL: /spreadsheets/d/[THIS_PART]/
[ ] Paste into SPREADSHEET_ID in backend/.env
[ ] Verify GOOGLE_CREDENTIALS_PATH=/app/google-credentials.json
[ ] Save backend/.env
```

---

## 🧪 Phase 8: Verify Setup (10 min)

```
[ ] Check credentials file exists:
    Windows: Test-Path .\.local\google-credentials.json
    Mac/Linux: test -f ./.local/google-credentials.json

[ ] Check not in git:
    git status | grep credentials
    (Should show nothing)

[ ] Start services:
    docker-compose build
    docker-compose up -d

[ ] Check logs:
    docker-compose logs backend
    (Look for successful messages)

[ ] Test API:
    curl http://localhost/api/financial/getSummary
    (Should return data)

[ ] Open dashboard:
    http://localhost
    (Should show your data)
```

---

## 📋 Final Verification

```
[ ] ✅ Google Cloud project created
[ ] ✅ Sheets API enabled
[ ] ✅ Service account created
[ ] ✅ JSON credentials downloaded
[ ] ✅ Credentials in .local/ directory
[ ] ✅ .local/ in .gitignore
[ ] ✅ Google Sheet shared with service account
[ ] ✅ backend/.env updated with SPREADSHEET_ID
[ ] ✅ Services start without errors
[ ] ✅ API returns sheet data
[ ] ✅ Dashboard displays data
[ ] ✅ Credentials not in git
```

---

## 🚨 Common Issues

| Issue | Quick Fix |
|-------|-----------|
| Can't find Service Accounts | Click menu (≡) → APIs & Services → Service Accounts |
| JSON didn't download | Try Service Account → Keys → Add Key → JSON |
| Permission denied on sheet | Make sure service account email is shared with "Editor" role |
| Backend can't find credentials | Verify .local/google-credentials.json exists |
| API returns 500 error | Check backend logs, verify SPREADSHEET_ID is correct |
| Frontend blank page | Press F12, check console for errors |

---

## ✨ Success Indicators

✅ **Setup is complete when:**
- Credentials file exists in `.local/` directory
- File is not in git (git-ignored)
- Backend logs show successful connection
- API endpoint returns data from your sheet
- Dashboard displays your financial data
- No errors in browser console

---

## 📚 Additional Resources

- **Full Setup Guide:** `GOOGLE_SHEETS_SETUP.md`
- **Local Testing:** `LOCAL_TESTING.md`
- **Production Deployment:** `DEPLOYMENT.md`
- **Security:** `SECURITY.md`
- **Quick Reference:** `QUICK_REFERENCE.md`

---

## ⏱️ Total Time

Estimated total time: **~40 minutes**

- Phase 1-4 (Cloud setup): ~15 min
- Phase 5-7 (Local setup): ~15 min
- Phase 8 (Verification): ~10 min

---

## 📞 Need Help?

If something doesn't work:
1. Check `GOOGLE_SHEETS_SETUP.md` for detailed instructions
2. Review troubleshooting section above
3. Check `LOCAL_TESTING.md` for testing guidance
4. Verify all files are in correct locations

**Status:** Ready to proceed with local testing! 🚀
