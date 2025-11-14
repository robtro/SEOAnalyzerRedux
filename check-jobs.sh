#!/bin/bash

echo "=========================================="
echo "SEO Analyzer - Job Status Check"
echo "=========================================="
echo ""

echo "1. Checking service status..."
sudo systemctl is-active seo-analyzer

echo ""
echo "2. Checking if Node is running on port 3000..."
sudo lsof -i :3000 | grep LISTEN

echo ""
echo "3. Checking for recent errors (last 50 lines)..."
sudo journalctl -u seo-analyzer -n 50 --no-pager | grep -i "error" | tail -10

echo ""
echo "4. Checking job processing logs (last 30 lines)..."
sudo journalctl -u seo-analyzer -n 30 --no-pager | grep -E "(job|Job|JOB|processing|Processing)"

echo ""
echo "5. Checking API logs (last 30 lines)..."
sudo journalctl -u seo-analyzer -n 30 --no-pager | grep -E "(api|API|/api/)"

echo ""
echo "6. Looking for .jobs directory..."
ls -la /home/rob/SEO/seoanalyzeragent-main/.jobs/ 2>/dev/null | head -20

echo ""
echo "7. Checking recent job files..."
find /home/rob/SEO/seoanalyzeragent-main/.jobs/ -type f -mmin -30 2>/dev/null | head -10

echo ""
echo "=========================================="
echo "Quick Log Commands:"
echo "  sudo journalctl -u seo-analyzer -f"
echo "  sudo journalctl -u seo-analyzer -n 100"
echo "=========================================="
