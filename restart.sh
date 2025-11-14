#!/bin/bash

# Quick restart script for SEO Analyzer service

echo "Restarting SEO Analyzer service..."
sudo systemctl restart seo-analyzer

echo "Waiting for service to start..."
sleep 2

echo ""
echo "Service status:"
sudo systemctl status seo-analyzer --no-pager -l | head -20

echo ""
echo "Recent logs:"
sudo journalctl -u seo-analyzer -n 10 --no-pager
