# Apache Integration - Quick Start Guide

## What Was Done

Your SEO Analyzer Next.js app has been configured to run alongside your existing Apache/PHP setup at `qt.jumpfly.com`.

### Files Created/Modified:

1. **next.config.js** - Updated with basePath `/seo-analyzer`
2. **apache-seo-analyzer.conf** - Apache reverse proxy configuration
3. **seo-analyzer.service** - Systemd service for auto-start and management
4. **install.sh** - Automated installation script
5. **DEPLOYMENT.md** - Comprehensive deployment and troubleshooting guide

### Architecture:

```
qt.jumpfly.com (Apache :80/443)
├── /                  → /var/www/html (Your existing PHP app)
└── /seo-analyzer      → http://localhost:3000 (Node.js Next.js app)
```

## Installation (Run Once)

Run the installation script with sudo:

```bash
cd /home/rob/SEO/seoanalyzeragent-main
sudo bash install.sh
```

This will:
- Enable Apache proxy modules
- Install Apache reverse proxy config
- Set up systemd service
- Restart Apache

## Starting the Service

After installation, start the SEO Analyzer service:

```bash
sudo systemctl start seo-analyzer
sudo systemctl status seo-analyzer
```

## Accessing the App

Once the service is running, access at:

**https://qt.jumpfly.com/seo-analyzer**

## Common Commands

```bash
# Start the service
sudo systemctl start seo-analyzer

# Stop the service
sudo systemctl stop seo-analyzer

# Restart the service
sudo systemctl restart seo-analyzer

# Check status
sudo systemctl status seo-analyzer

# View logs in real-time
sudo journalctl -u seo-analyzer -f

# Check Apache error logs
sudo tail -f /var/log/apache2/error.log
```

## Testing

### Test Node app directly:
```bash
# Should return HTML
curl http://localhost:3000/seo-analyzer
```

### Test through Apache:
```bash
# Should return HTML (same as above)
curl https://qt.jumpfly.com/seo-analyzer
```

## Troubleshooting

### Service won't start:
```bash
# Check detailed logs
sudo journalctl -u seo-analyzer -xe

# Try running manually to see errors
cd /home/rob/SEO/seoanalyzeragent-main
source ~/.nvm/nvm.sh
nvm use 21
npm start
```

### 502 Bad Gateway:
- The Node app is not running. Start it with `sudo systemctl start seo-analyzer`
- Check if port 3000 is in use: `sudo lsof -i :3000`

### 404 Not Found on /seo-analyzer:
- Apache config might not be loaded
- Run: `sudo systemctl restart apache2`
- Verify: `cat /etc/apache2/sites-enabled/000-default-le-ssl.conf | grep seo-analyzer`

## Making Code Changes

When you update the code:

```bash
cd /home/rob/SEO/seoanalyzeragent-main

# Make your changes...

# Rebuild
source ~/.nvm/nvm.sh
nvm use 21
npm run build

# Restart the service
sudo systemctl restart seo-analyzer
```

## Logs

```bash
# Service logs (Node.js app)
sudo journalctl -u seo-analyzer -f

# Apache access log
sudo tail -f /var/log/apache2/access.log

# Apache error log
sudo tail -f /var/log/apache2/error.log
```

## Auto-start on Boot

The service is configured to start automatically on server boot. To disable:

```bash
sudo systemctl disable seo-analyzer
```

To enable again:

```bash
sudo systemctl enable seo-analyzer
```

## Adding Authentication (Future)

When you're ready to add PHP authentication, see the "Adding Authentication" section in DEPLOYMENT.md

Basic approach:
1. PHP sets authentication cookie/session
2. Apache passes auth headers to Node app
3. Node app validates the headers before serving content

## Security Notes

- ✓ Port 3000 is only accessible locally (not from internet)
- ✓ All external traffic goes through Apache with SSL
- ✓ Service runs as user 'rob' (not root)
- ✓ API keys are in .env (ensure proper permissions: `chmod 600 .env`)

## Quick Status Check

Run this to verify everything is working:

```bash
# Check if service is running
sudo systemctl is-active seo-analyzer

# Check if Node is listening on 3000
sudo lsof -i :3000

# Test endpoint
curl -I http://localhost:3000/seo-analyzer

# Test through Apache
curl -I https://qt.jumpfly.com/seo-analyzer
```

## Need Help?

See `DEPLOYMENT.md` for comprehensive troubleshooting and advanced configuration options.
