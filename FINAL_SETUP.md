# SEO Analyzer - Final Setup Complete
# redux (actually secure) authenticated+apache+max-fix version. 

## What's Been Configured

### 1. Apache Integration
- **URL**: `https://qt.jumpfly.com/seo-analyzer`
- **Reverse Proxy**: Apache proxies requests to Node.js on port 3000
- **SSL**: All traffic goes through Apache with your existing SSL certificate

### 2. Authentication
- **PHP Session Integration**: Uses your existing PHP session system
- **Session Check**: Validates `$_SESSION['access_token']`
- **Redirect**: Unauthenticated users redirected to `/logout`
- **Validation API**: `/var/www/html/api/validate-session.php`

### 3. API Calls Fixed
- **Base Path**: All API calls now use `/seo-analyzer/api/*`
- **Utility**: Created `/lib/api.ts` with `apiFetch()` function
- **Updated Files**:
  - `app/page.tsx`
  - `components/ChatSidebar.tsx`
  - `components/ResultsHeader.tsx`
  - `components/SearchBar.tsx`

### 4. Dynamic Rendering
- **Middleware**: Catches all routes including root `/seo-analyzer`
- **Force Dynamic**: Pages render on-demand (not statically cached)
- **Logging**: Added auth logs to help debug issues

## 🚀 Deployment

### Restart the Service
```bash
cd /home/rob/SEO/seoanalyzeragent-main
bash restart.sh
```

### Verify Authentication
```bash
# Test redirect (should go to /logout)
curl -I https://qt.jumpfly.com/seo-analyzer

# View logs
sudo journalctl -u seo-analyzer -f | grep Auth
```

## 🔧 Configuration Files

### Apache
- **Config**: `/etc/apache2/conf-available/apache-seo-analyzer.conf`
- **Enabled**: `/etc/apache2/conf-enabled/apache-seo-analyzer.conf`
- **Included In**: `/etc/apache2/sites-available/000-default-le-ssl.conf`

### Systemd
- **Service**: `/etc/systemd/system/seo-analyzer.service`
- **User**: Runs as `rob`
- **Node Version**: Uses Node 21 via nvm

### Next.js
- **Config**: `next.config.js` - basePath: `/seo-analyzer`
- **Layout**: `app/layout.tsx` - force-dynamic rendering
- **Middleware**: `middleware.ts` - authentication checks
- **API Utility**: `lib/api.ts` - handles basePath for API calls

## 📊 Testing

### 1. Test Authentication
```bash
# Without login - should redirect to /logout
curl -I https://qt.jumpfly.com/seo-analyzer

# Expected:
# HTTP/1.1 307 Temporary Redirect
# Location: https://qt.jumpfly.com/logout?redirect=...
```

### 2. Test API Calls
Once logged in, check browser console:
```
# API calls should be:
/seo-analyzer/api/analyze
/seo-analyzer/api/chat
/seo-analyzer/api/jobs/...

# NOT:
/api/analyze  ❌
```

### 3. Test Full Flow
1. Visit `https://qt.jumpfly.com/seo-analyzer`
2. Should redirect to `/logout`
3. Log in to your PHP app
4. Visit `/seo-analyzer` again
5. Should load the SEO Analyzer interface
6. Submit a search query
7. API calls should work (check Network tab)

## 🐛 Troubleshooting

### Authentication Not Working
```bash
# Check middleware logs
sudo journalctl -u seo-analyzer -f | grep Auth

# Test PHP validation API
curl http://localhost/api/validate-session.php
# Should return: {"authenticated":false,"timestamp":...}
```

### API Calls Going to Wrong URL
```bash
# Check browser console for errors
# API calls should have /seo-analyzer prefix
# If not, clear browser cache and hard reload
```

### Service Won't Start
```bash
# Check service status
sudo systemctl status seo-analyzer

# Check detailed logs
sudo journalctl -u seo-analyzer -xe

# Test manually
cd /home/rob/SEO/seoanalyzeragent-main
source ~/.nvm/nvm.sh && nvm use 21
npm start
```

### 502 Bad Gateway
```bash
# Node app not running
sudo systemctl start seo-analyzer

# Check if port 3000 is in use
sudo lsof -i :3000
```

## 📝 Key Files Summary

| File | Purpose |
|------|---------|
| `middleware.ts` | Authentication checks on every request |
| `lib/api.ts` | API utility with basePath handling |
| `next.config.js` | basePath configuration |
| `app/layout.tsx` | Force dynamic rendering |
| `apache-seo-analyzer.conf` | Apache reverse proxy config |
| `seo-analyzer.service` | Systemd service definition |
| `/var/www/html/api/validate-session.php` | PHP session validation |

## 🔐 Security

✅ Port 3000 only accessible from localhost
✅ All external traffic via Apache with SSL
✅ PHP session validation on every request
✅ 1-hour session timeout (matches PHP app)
✅ Service runs as non-root user (rob)

## 🎯 Next Steps

1. **Restart the service**: `bash restart.sh`
2. **Test authentication**: Try accessing without login
3. **Test full flow**: Log in and submit a search
4. **Monitor logs**: `sudo journalctl -u seo-analyzer -f`

## 📚 Documentation Files

- `APACHE_INTEGRATION.md` - Quick start guide
- `DEPLOYMENT.md` - Comprehensive deployment guide
- `AUTHENTICATION.md` - Authentication details
- `install.sh` - Initial installation script
- `restart.sh` - Quick restart script
- `test-auth.sh` - Authentication testing script

## ✨ Success Criteria

- [ ] `/seo-analyzer` redirects to `/logout` when not logged in
- [ ] Can access `/seo-analyzer` after logging into PHP app
- [ ] API calls use `/seo-analyzer/api/*` paths
- [ ] Search functionality works end-to-end
- [ ] Service auto-starts on server boot

---

**All configuration complete!** Run `bash restart.sh` to deploy the final version.
