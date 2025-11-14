#!/bin/bash

# SEO Analyzer - Apache Integration Installation Script
# Run this script with: sudo bash install.sh
# Because it's all hyper complicated now.
# Security? ADDED. (lol)
# Routing? FIXED.
# SSL? FIXED.
# Cross Scripting Vulnerabilities? FIXED.


set -e

echo "==========================================="
echo "SEO Analyzer - Apache Integration Setup"
echo "==========================================="
echo ""

# Check if running as root
if [ "$EUID" -ne 0 ]; then
    echo "ERROR: Please run this script with sudo:"
    echo "  sudo bash install.sh"
    exit 1
fi

APP_DIR="/home/rob/SEO/seoanalyzeragent-main"
APACHE_CONF_DIR="/etc/apache2"

echo "Step 1: Enabling Apache proxy modules..."
a2enmod proxy proxy_http proxy_wstunnel headers rewrite
echo "✓ Apache modules enabled"
echo ""

echo "Step 2: Installing Apache configuration..."
cp "$APP_DIR/apache-seo-analyzer.conf" "$APACHE_CONF_DIR/conf-available/"
ln -sf "$APACHE_CONF_DIR/conf-available/apache-seo-analyzer.conf" "$APACHE_CONF_DIR/conf-enabled/"
echo "✓ Apache configuration installed"
echo ""

echo "Step 3: Updating SSL virtual host configuration..."
# Backup existing SSL config
cp "$APACHE_CONF_DIR/sites-available/000-default-le-ssl.conf" \
   "$APACHE_CONF_DIR/sites-available/000-default-le-ssl.conf.backup.$(date +%Y%m%d-%H%M%S)"

# Add include for SEO analyzer config if not already present
if ! grep -q "apache-seo-analyzer.conf" "$APACHE_CONF_DIR/sites-available/000-default-le-ssl.conf"; then
    # Insert before </VirtualHost>
    sed -i '/<\/VirtualHost>/i \    # SEO Analyzer Node.js app\n    Include conf-enabled/apache-seo-analyzer.conf' \
        "$APACHE_CONF_DIR/sites-available/000-default-le-ssl.conf"
    echo "✓ SSL config updated"
else
    echo "✓ SSL config already includes SEO analyzer"
fi
echo ""

echo "Step 4: Installing systemd service..."
cp "$APP_DIR/seo-analyzer.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable seo-analyzer.service
echo "✓ Systemd service installed and enabled"
echo ""

echo "Step 5: Testing Apache configuration..."
apache2ctl configtest
echo ""

echo "Step 6: Restarting Apache..."
systemctl restart apache2
echo "✓ Apache restarted"
echo ""

echo "==========================================="
echo "Installation Complete!"
echo "==========================================="
echo ""
echo "Next steps:"
echo "1. Build the Next.js app: cd $APP_DIR && npm run build"
echo "2. Start the service: sudo systemctl start seo-analyzer"
echo "3. Check status: sudo systemctl status seo-analyzer"
echo "4. View logs: sudo journalctl -u seo-analyzer -f"
echo ""
echo "Access your app at: https://qt.jumpfly.com/seo-analyzer"
echo ""
echo "Troubleshooting:"
echo "  - Apache logs: tail -f /var/log/apache2/error.log"
echo "  - Service logs: sudo journalctl -u seo-analyzer -f"
echo "  - Test Node app directly: cd $APP_DIR && npm start"
echo ""
