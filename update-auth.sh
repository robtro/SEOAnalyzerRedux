#!/bin/bash

# SEO Analyzer - Authentication Update Script
# Run with: sudo bash update-auth.sh

set -e

echo "==========================================="
echo "SEO Analyzer - Authentication Update"
echo "==========================================="
echo ""

# Check if running as root
if [ "$EUID" -ne 0 ]; then
    echo "ERROR: Please run this script with sudo:"
    echo "  sudo bash update-auth.sh"
    exit 1
fi

APP_DIR="/home/rob/SEO/seoanalyzeragent-main"
APACHE_CONF_DIR="/etc/apache2"

echo "Step 1: Updating Apache configuration..."
cp "$APP_DIR/apache-seo-analyzer.conf" "$APACHE_CONF_DIR/conf-available/"
echo "✓ Apache configuration updated"
echo ""

echo "Step 2: Testing Apache configuration..."
apache2ctl configtest
echo ""

echo "Step 3: Reloading Apache..."
systemctl reload apache2
echo "✓ Apache reloaded"
echo ""

echo "Step 4: Restarting SEO Analyzer service..."
systemctl restart seo-analyzer
echo "✓ Service restarted"
echo ""

echo "Step 5: Checking service status..."
sleep 2
systemctl status seo-analyzer --no-pager -l
echo ""

echo "==========================================="
echo "Authentication Update Complete!"
echo "==========================================="
echo ""
echo "Testing:"
echo "1. Access: https://qt.jumpfly.com/seo-analyzer"
echo "2. If not logged in, you should be redirected to /logout"
echo "3. Log in to your PHP app first, then try again"
echo ""
echo "Monitoring:"
echo "  - Service logs: sudo journalctl -u seo-analyzer -f"
echo "  - Apache logs: sudo tail -f /var/log/apache2/error.log"
echo ""
echo "Testing validation API:"
echo "  curl http://localhost/api/validate-session.php"
echo ""
