#!/bin/bash

echo "=========================================="
echo "SEO Analyzer - Log Viewer"
echo "=========================================="
echo ""
echo "Service logs are stored in systemd journal"
echo "Location: journalctl -u seo-analyzer"
echo ""
echo "Choose an option:"
echo ""
echo "1. View last 50 lines"
echo "2. View last 100 lines"
echo "3. Follow logs in real-time (Ctrl+C to exit)"
echo "4. View only errors"
echo "5. Search logs for keyword"
echo ""
read -p "Enter choice (1-5): " choice

case $choice in
  1)
    echo ""
    echo "Last 50 lines:"
    echo "=========================================="
    sudo journalctl -u seo-analyzer -n 50 --no-pager
    ;;
  2)
    echo ""
    echo "Last 100 lines:"
    echo "=========================================="
    sudo journalctl -u seo-analyzer -n 100 --no-pager
    ;;
  3)
    echo ""
    echo "Following logs in real-time (press Ctrl+C to exit)..."
    echo "=========================================="
    sudo journalctl -u seo-analyzer -f
    ;;
  4)
    echo ""
    echo "Error logs:"
    echo "=========================================="
    sudo journalctl -u seo-analyzer -n 200 --no-pager | grep -i "error"
    ;;
  5)
    read -p "Enter search keyword: " keyword
    echo ""
    echo "Searching for: $keyword"
    echo "=========================================="
    sudo journalctl -u seo-analyzer -n 500 --no-pager | grep -i "$keyword"
    ;;
  *)
    echo "Invalid choice"
    ;;
esac
