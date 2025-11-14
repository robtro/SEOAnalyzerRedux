#!/bin/bash

echo "Restart the service first with: bash restart.sh"
echo ""
echo "Then run this to test and view logs:"
echo ""
echo "Testing /seo-analyzer in background..."

# Make a request in background
curl -I https://qt.jumpfly.com/seo-analyzer > /tmp/seo-test.txt 2>&1 &

sleep 2

echo ""
echo "Response headers:"
cat /tmp/seo-test.txt | grep -E "(HTTP|Location)"

echo ""
echo "Service logs (last 20 lines with Auth):"
sudo journalctl -u seo-analyzer -n 20 --no-pager | grep -E "(Auth|ERROR|error)"

echo ""
echo "All recent logs:"
sudo journalctl -u seo-analyzer -n 10 --no-pager
