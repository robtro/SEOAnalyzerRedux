#!/bin/bash

echo "=========================================="
echo "SEO Analyzer - Authentication Test"
echo "=========================================="
echo ""

echo "1. Testing PHP validation API..."
echo "   curl http://localhost/api/validate-session.php"
RESULT=$(curl -s http://localhost/api/validate-session.php)
echo "   Result: $RESULT"
echo ""

echo "2. Testing Node app directly (should redirect)..."
echo "   curl -I http://localhost:3000/seo-analyzer"
curl -I http://localhost:3000/seo-analyzer 2>&1 | grep -E "(HTTP|Location)"
echo ""

echo "3. Testing through Apache (should redirect)..."
echo "   curl -I https://qt.jumpfly.com/seo-analyzer"
curl -I https://qt.jumpfly.com/seo-analyzer 2>&1 | grep -E "(HTTP|Location)"
echo ""

echo "4. Testing API route (should redirect)..."
echo "   curl -I http://localhost:3000/seo-analyzer/api/analyze"
curl -I http://localhost:3000/seo-analyzer/api/analyze 2>&1 | grep -E "(HTTP|Location)"
echo ""

echo "=========================================="
echo "If you see '307 Temporary Redirect' with"
echo "Location: https://qt.jumpfly.com/logout"
echo "then authentication is working!"
echo "=========================================="
