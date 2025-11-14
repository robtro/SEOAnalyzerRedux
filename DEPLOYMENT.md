# SEO Analyzer - Apache Integration Deployment Guide

This guide will help you deploy the SEO Analyzer Next.js application alongside your existing Apache/PHP setup.

## Overview

The SEO Analyzer will be accessible at: `https://qt.jumpfly.com/seo-analyzer`

- **Backend**: Next.js running on port 3000
- **Frontend Proxy**: Apache reverse proxy at `/seo-analyzer`
- **Process Management**: systemd service
- **Integration**: Runs alongside existing PHP app at `/var/www/`

## Prerequisites

### 1. Node.js Version
Next.js requires Node.js >= 20.9.0. Current version: **20.1.0** (needs upgrade)

**Upgrade Node.js:**
```bash
# Using nvm (recommended)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.bashrc
nvm install 20
nvm use 20
nvm alias default 20

# Or using NodeSource
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify version
node --version  # Should be >= 20.9.0
```

### 2. API Keys
Ensure your `.env` file has all required API keys:
```bash
cat .env
```

Should contain:
- `SERPAPI_KEY`
- `FIRECRAWL_API_KEY`
- `OPENAI_API_KEY`

## Installation Steps

### Step 1: Update Node.js
First upgrade Node.js to >= 20.9.0 (see Prerequisites above)

### Step 2: Build the Next.js Application
```bash
cd /home/rob/SEO/seoanalyzeragent-main
npm run build
```

This creates the production-optimized build in `.next/` directory.

### Step 3: Run the Installation Script
```bash
cd /home/rob/SEO/seoanalyzeragent-main
sudo bash install.sh
```

This script will:
- Enable Apache proxy modules
- Install Apache reverse proxy configuration
- Update SSL virtual host
- Install and enable systemd service
- Restart Apache

### Step 4: Start the SEO Analyzer Service
```bash
sudo systemctl start seo-analyzer
sudo systemctl status seo-analyzer
```

### Step 5: Verify It's Working
```bash
# Check service status
sudo systemctl status seo-analyzer

# View real-time logs
sudo journalctl -u seo-analyzer -f

# Test the endpoint
curl http://localhost:3000/seo-analyzer
```

## Accessing the Application

Once deployed, access at: **https://qt.jumpfly.com/seo-analyzer**

## Files Created

- `apache-seo-analyzer.conf` - Apache reverse proxy configuration
- `seo-analyzer.service` - Systemd service definition
- `install.sh` - Automated installation script
- `next.config.js` - Updated with basePath `/seo-analyzer`

## Architecture

```
Internet
    ↓
Apache (Port 80/443) - qt.jumpfly.com
    ├── /              → /var/www/html (PHP app)
    └── /seo-analyzer  → Proxy to localhost:3000 (Node.js)
                            ↓
                        Next.js App (Port 3000)
                        Managed by systemd
```

## Service Management

```bash
# Start service
sudo systemctl start seo-analyzer

# Stop service
sudo systemctl stop seo-analyzer

# Restart service
sudo systemctl restart seo-analyzer

# Check status
sudo systemctl status seo-analyzer

# Enable auto-start on boot
sudo systemctl enable seo-analyzer

# Disable auto-start
sudo systemctl disable seo-analyzer

# View logs
sudo journalctl -u seo-analyzer -f

# View recent logs
sudo journalctl -u seo-analyzer -n 100
```

## Troubleshooting

### Service Won't Start
```bash
# Check service status
sudo systemctl status seo-analyzer

# View detailed logs
sudo journalctl -u seo-analyzer -xe

# Check if port 3000 is in use
sudo lsof -i :3000

# Test app manually
cd /home/rob/SEO/seoanalyzeragent-main
npm start
```

### Apache Errors
```bash
# Check Apache error log
sudo tail -f /var/log/apache2/error.log

# Test Apache configuration
sudo apache2ctl configtest

# Check if proxy modules are enabled
apache2ctl -M | grep proxy
```

### 502 Bad Gateway
This means Apache can't reach the Node app:
```bash
# Check if Node app is running
sudo systemctl status seo-analyzer

# Check if it's listening on port 3000
sudo netstat -tlnp | grep 3000

# Try accessing directly
curl http://localhost:3000/seo-analyzer
```

### 404 Not Found
If you get 404 on /seo-analyzer:
```bash
# Verify Apache config includes SEO analyzer
cat /etc/apache2/sites-enabled/000-default-le-ssl.conf | grep seo-analyzer

# Verify config is enabled
ls -la /etc/apache2/conf-enabled/ | grep seo-analyzer

# Reload Apache
sudo systemctl reload apache2
```

### SSL Certificate Issues
If SSL is not working:
```bash
# Check certificate files exist
sudo ls -la /etc/letsencrypt/live/qt.jumpfly.com/

# Renew if needed
sudo certbot renew
```

## Updating the Application

When you make code changes:

```bash
# Pull latest code
cd /home/rob/SEO/seoanalyzeragent-main
git pull  # or update files manually

# Rebuild
npm run build

# Restart service
sudo systemctl restart seo-analyzer
```

## Adding Authentication (Future)

When ready to add PHP authentication:

1. **Update Apache config** (`apache-seo-analyzer.conf`):
   ```apache
   <Location /seo-analyzer>
       # Check for PHP session
       RequestHeader set X-Auth-User "%{REMOTE_USER}e"

       # Or check for specific cookie
       SetEnvIf Cookie "PHPSESSID=([^;]+)" PHPSESSID=$1
       RequestHeader set X-Session-ID %{PHPSESSID}e
   </Location>
   ```

2. **Add authentication middleware** in Next.js (`app/middleware.ts`):
   ```typescript
   import { NextRequest, NextResponse } from 'next/server';

   export function middleware(request: NextRequest) {
     const authUser = request.headers.get('x-auth-user');
     const sessionId = request.headers.get('x-session-id');

     if (!authUser && !sessionId) {
       return NextResponse.redirect(new URL('/login', request.url));
     }

     return NextResponse.next();
   }
   ```

3. **Reload Apache and restart service**:
   ```bash
   sudo systemctl reload apache2
   sudo systemctl restart seo-analyzer
   ```

## Monitoring

### View Real-time Logs
```bash
# Service logs
sudo journalctl -u seo-analyzer -f

# Apache access logs
sudo tail -f /var/log/apache2/access.log

# Apache error logs
sudo tail -f /var/log/apache2/error.log
```

### Check Resource Usage
```bash
# CPU and memory usage
ps aux | grep node

# Detailed stats
top -p $(pgrep -f "npm start")
```

## Security Considerations

1. **Firewall**: Only port 80/443 should be open. Port 3000 should NOT be accessible externally.
   ```bash
   sudo ufw status
   ```

2. **API Keys**: The `.env` file contains sensitive API keys. Ensure proper permissions:
   ```bash
   chmod 600 /home/rob/SEO/seoanalyzeragent-main/.env
   ```

3. **Process Isolation**: The systemd service runs as user `rob` (not root)

4. **HTTPS Only**: All traffic goes through Apache with SSL/TLS

## Backup and Restore

### Backup
```bash
# Backup configuration files
sudo tar -czf seo-analyzer-backup-$(date +%Y%m%d).tar.gz \
    /home/rob/SEO/seoanalyzeragent-main \
    /etc/apache2/conf-available/apache-seo-analyzer.conf \
    /etc/systemd/system/seo-analyzer.service
```

### Restore
```bash
# Extract backup
sudo tar -xzf seo-analyzer-backup-YYYYMMDD.tar.gz -C /

# Reload configurations
sudo systemctl daemon-reload
sudo systemctl reload apache2
sudo systemctl restart seo-analyzer
```

## Performance Tuning

### For Production
Update `seo-analyzer.service` to add:
```ini
[Service]
Environment="NODE_ENV=production"
Environment="PORT=3000"
Environment="NODE_OPTIONS=--max-old-space-size=2048"
```

Then:
```bash
sudo systemctl daemon-reload
sudo systemctl restart seo-analyzer
```

## Support

- **Service Issues**: Check systemd logs with `journalctl -u seo-analyzer -f`
- **Apache Issues**: Check `/var/log/apache2/error.log`
- **Node.js Issues**: Test manually with `npm start` in the app directory
- **API Issues**: Verify API keys in `.env` file

## Quick Reference

| Task | Command |
|------|---------|
| Start service | `sudo systemctl start seo-analyzer` |
| Stop service | `sudo systemctl stop seo-analyzer` |
| Restart service | `sudo systemctl restart seo-analyzer` |
| View logs | `sudo journalctl -u seo-analyzer -f` |
| Test config | `sudo apache2ctl configtest` |
| Reload Apache | `sudo systemctl reload apache2` |
| Check status | `sudo systemctl status seo-analyzer` |
| Rebuild app | `npm run build` |
| Test locally | `curl http://localhost:3000/seo-analyzer` |
