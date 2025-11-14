# Authentication Integration Guide

## Overview

The SEO Analyzer Node.js app is now integrated with your existing PHP session-based authentication system.

### How It Works

```
User Request → Apache (qt.jumpfly.com)
                  ↓
            [Has PHPSESSID Cookie?]
                  ↓
         Node.js App (port 3000)
                  ↓
         [Middleware validates session]
                  ↓
         Calls PHP API: /api/validate-session.php
                  ↓
    [PHP checks $_SESSION['access_token']]
                  ↓
    ┌─────────────┴─────────────┐
    ↓                           ↓
Authenticated              Not Authenticated
    ↓                           ↓
Show App                 Redirect to /logout
```

## Files Created/Modified

### 1. PHP Validation API
**Location**: `/var/www/html/api/validate-session.php`

This endpoint validates PHP sessions for the Node.js app:
- Checks `$_SESSION['access_token']`
- Validates session timeout (1 hour)
- Only accessible from localhost (security)
- Returns JSON: `{"authenticated": true/false}`

### 2. Next.js Middleware
**Location**: `/home/rob/SEO/seoanalyzeragent-main/middleware.ts`

Authentication middleware that:
- Runs on every request to the Node.js app
- Passes cookies to PHP validation API
- Redirects to `/logout` if not authenticated
- Allows authenticated users to proceed

### 3. Apache Configuration
**Location**: `/home/rob/SEO/seoanalyzeragent-main/apache-seo-analyzer.conf`

Updated to:
- Pass cookies automatically to Node.js app
- Maintain session state across PHP and Node

## Deployment

### Apply Authentication Updates

Run the update script with sudo:

```bash
cd /home/rob/SEO/seoanalyzeragent-main
sudo bash update-auth.sh
```

This will:
- Update Apache configuration
- Reload Apache
- Restart the Node.js service
- Display status

## Testing

### 1. Test PHP Validation API

```bash
# Should return {"authenticated":false} if not logged in
curl http://localhost/api/validate-session.php

# Or test via Apache
curl https://qt.jumpfly.com/api/validate-session.php
```

### 2. Test Authentication Flow

**Without Login:**
```bash
# Should redirect to /logout
curl -I https://qt.jumpfly.com/seo-analyzer
```

**With Login:**
1. Log in to your PHP app at https://qt.jumpfly.com
2. Access https://qt.jumpfly.com/seo-analyzer
3. You should see the SEO Analyzer (authenticated)

### 3. Test Session Timeout

Sessions expire after 1 hour of inactivity (same as PHP app).

To test:
1. Log in and access /seo-analyzer
2. Wait 1 hour (or modify timeout in code)
3. Refresh - should redirect to /logout

## Authentication Flow Details

### When User is NOT Authenticated:

1. User visits `https://qt.jumpfly.com/seo-analyzer`
2. Node.js middleware checks session via PHP API
3. PHP returns `{"authenticated": false}`
4. Middleware redirects to `/logout?redirect=/seo-analyzer`
5. User logs in via your PHP login system
6. After login, user can access `/seo-analyzer`

### When User IS Authenticated:

1. User visits `https://qt.jumpfly.com/seo-analyzer`
2. Browser sends PHPSESSID cookie
3. Node.js middleware validates via PHP API
4. PHP checks `$_SESSION['access_token']`
5. PHP returns `{"authenticated": true}`
6. Middleware allows request to proceed
7. User sees the SEO Analyzer app

## Session Sharing

The Node.js app **shares the same PHP session** because:
- Both apps run on the same domain (qt.jumpfly.com)
- Apache passes the PHPSESSID cookie to Node.js
- Node.js validates the session via PHP API
- Session state remains in PHP (single source of truth)

## Security Features

### 1. Localhost-Only Validation API
The PHP validation endpoint only accepts requests from localhost:
```php
$allowed_ips = ['127.0.0.1', '::1', 'localhost'];
```
This prevents external access to the validation API.

### 2. Session Timeout
Sessions expire after 1 hour (3600 seconds), same as your main PHP app.

### 3. HTTPS Only
All traffic goes through Apache with SSL/TLS encryption.

### 4. No Session Storage in Node
The Node.js app doesn't store or modify session data - it only validates via PHP.

## Troubleshooting

### Users Can't Access /seo-analyzer

**Check if validation API works:**
```bash
curl http://localhost/api/validate-session.php
```

**Expected response (not logged in):**
```json
{"authenticated":false,"timestamp":1234567890}
```

**Check Node.js logs:**
```bash
sudo journalctl -u seo-analyzer -f
```

Look for authentication-related errors like:
- `[Auth] Validation failed: 500`
- `[Auth] Session validation error`
- `[Auth] Unauthorized access to: /seo-analyzer`

### Validation API Returns 403 Forbidden

The validation API only accepts requests from localhost. If you see 403:
- Verify the request is coming from localhost
- Check the REMOTE_ADDR in Apache logs

### Validation API Returns 500 Error

**Check PHP error logs:**
```bash
sudo tail -f /var/log/apache2/error.log
```

Common issues:
- Session configuration problems
- Missing session files/permissions
- PHP errors in validate-session.php

### Infinite Redirect Loop

If you get redirected to /logout repeatedly:
1. Check that your PHP app sets `$_SESSION['access_token']`
2. Verify the PHPSESSID cookie is being set
3. Check browser cookies: PHPSESSID should exist for qt.jumpfly.com

### Session Not Persisting

If sessions don't persist across requests:
1. Check session cookie settings in php.ini
2. Verify session save path has write permissions
3. Check that cookies are being sent (browser dev tools)

## Customization

### Change Session Timeout

Edit both files to match:

**1. PHP Validation API** (`/var/www/html/api/validate-session.php`):
```php
$timeout_duration = 7200; // 2 hours in seconds
```

**2. Your main PHP app** (`/var/www/html/index.php`):
```php
$timeout_duration = 7200; // Keep them in sync
```

### Change Logout URL

Edit middleware.ts:
```typescript
const LOGOUT_URL = '/your-logout-page';
```

Then rebuild:
```bash
cd /home/rob/SEO/seoanalyzeragent-main
source ~/.nvm/nvm.sh && nvm use 21
npm run build
sudo systemctl restart seo-analyzer
```

### Add Public Pages (No Auth Required)

Edit middleware.ts:
```typescript
const PUBLIC_PATHS: string[] = [
  '/seo-analyzer/public',
  '/seo-analyzer/help'
];
```

Then rebuild and restart.

### Pass User Data to Node App

If you need user information in the Node app:

**1. Update PHP validation API** to return user data:
```php
echo json_encode([
    'authenticated' => $authenticated,
    'user' => [
        'id' => $_SESSION['user_id'] ?? null,
        'email' => $_SESSION['user_email'] ?? null,
        'name' => $_SESSION['user_name'] ?? null,
    ]
]);
```

**2. Update middleware.ts** to use the data:
```typescript
const data = await response.json();
if (data.authenticated) {
    // Store user data in request header
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('X-User-ID', data.user.id);
    requestHeaders.set('X-User-Email', data.user.email);

    return NextResponse.next({
        request: {
            headers: requestHeaders,
        }
    });
}
```

**3. Access in your Next.js app**:
```typescript
// In API routes or server components
const userId = request.headers.get('x-user-id');
const userEmail = request.headers.get('x-user-email');
```

## Monitoring

### View Authentication Logs

```bash
# Real-time Node.js logs
sudo journalctl -u seo-analyzer -f | grep Auth

# Recent authentication events
sudo journalctl -u seo-analyzer -n 100 | grep Auth
```

### Test Validation Performance

```bash
# Time the validation API
time curl http://localhost/api/validate-session.php
```

Should respond in < 100ms typically.

## Performance Considerations

### Caching

The middleware validates on **every request**. For high traffic:

1. Consider adding short-term caching in middleware
2. Cache validation results for 30-60 seconds
3. Implement session token caching

Example (advanced):
```typescript
// Simple in-memory cache (single server only)
const cache = new Map<string, {valid: boolean, expires: number}>();

async function validateSessionCached(cookies: string): Promise<boolean> {
  const cached = cache.get(cookies);
  if (cached && cached.expires > Date.now()) {
    return cached.valid;
  }

  const isValid = await validateSession(cookies);
  cache.set(cookies, {
    valid: isValid,
    expires: Date.now() + 30000 // 30 seconds
  });

  return isValid;
}
```

## Security Best Practices

1. **HTTPS Only**: Always use HTTPS in production (already configured)
2. **HttpOnly Cookies**: Ensure PHPSESSID uses HttpOnly flag
3. **Secure Cookies**: Set Secure flag on cookies in production
4. **Session Regeneration**: Regenerate session ID after login
5. **CSRF Protection**: Implement CSRF tokens for state-changing operations

### Check Cookie Security

In your PHP app configuration:
```php
ini_set('session.cookie_httponly', 1);
ini_set('session.cookie_secure', 1);  // HTTPS only
ini_set('session.cookie_samesite', 'Strict');
```

## Backup and Rollback

### Backup Current Setup

```bash
sudo tar -czf seo-auth-backup-$(date +%Y%m%d).tar.gz \
    /var/www/html/api/validate-session.php \
    /home/rob/SEO/seoanalyzeragent-main/middleware.ts \
    /home/rob/SEO/seoanalyzeragent-main/apache-seo-analyzer.conf
```

### Rollback Authentication

To remove authentication:

```bash
cd /home/rob/SEO/seoanalyzeragent-main

# Remove middleware
rm middleware.ts

# Rebuild
source ~/.nvm/nvm.sh && nvm use 21
npm run build

# Restart
sudo systemctl restart seo-analyzer
```

## Summary

✅ **PHP Validation API**: `/var/www/html/api/validate-session.php`
✅ **Next.js Middleware**: `middleware.ts`
✅ **Apache Config**: Updated to pass cookies
✅ **Session Sharing**: Both apps use same PHP session
✅ **Redirect**: Unauthenticated users go to `/logout`
✅ **Security**: Localhost-only validation, HTTPS, session timeout

**Deploy with**: `sudo bash update-auth.sh`
**Test**: Visit https://qt.jumpfly.com/seo-analyzer
**Logs**: `sudo journalctl -u seo-analyzer -f`
