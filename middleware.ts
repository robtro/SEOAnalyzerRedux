import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Authentication Middleware for SEO Analyzer
 *
 * Validates PHP sessions by calling the PHP validation API
 * Redirects to /logout if not authenticated
 */

const LOGOUT_URL = 'https://qt.jumpfly.com/logout';
const PHP_VALIDATION_URL = 'http://localhost/api/validate-session.php';

// Pages that don't require authentication (none for now)
const PUBLIC_PATHS: string[] = [];

/**
 * Validates session with PHP backend
 */
async function validateSession(cookies: string): Promise<boolean> {
  try {
    const response = await fetch(PHP_VALIDATION_URL, {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'X-Requested-With': 'XMLHttpRequest',
      },
      // Use a timeout to prevent hanging
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      console.error('[Auth] Validation failed:', response.status);
      return false;
    }

    const data = await response.json();
    return data.authenticated === true;
  } catch (error) {
    console.error('[Auth] Session validation error:', error);
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  console.log('[Auth] Middleware triggered for:', pathname);

  // Skip middleware for static files
  if (
    pathname.startsWith('/_next/static') ||
    pathname.startsWith('/_next/image') ||
    pathname === '/favicon.ico'
  ) {
    console.log('[Auth] Skipping static file:', pathname);
    return NextResponse.next();
  }

  // Allow internal API calls with secret token (for job processing)
  const internalSecret = request.headers.get('x-internal-secret');
  const expectedSecret = process.env.INTERNAL_API_SECRET;
  if (internalSecret && expectedSecret && internalSecret === expectedSecret) {
    console.log('[Auth] Internal API call authenticated, allowing:', pathname);
    return NextResponse.next();
  }

  // Check if path is public
  const isPublicPath = PUBLIC_PATHS.some(path => pathname.startsWith(path));
  if (isPublicPath) {
    console.log('[Auth] Public path, allowing:', pathname);
    return NextResponse.next();
  }

  // Get cookies from request
  const cookieHeader = request.headers.get('cookie') || '';

  console.log('[Auth] Validating session for:', pathname);

  // Validate session with PHP backend
  const isAuthenticated = await validateSession(cookieHeader);

  console.log('[Auth] Authentication result:', isAuthenticated);

  if (!isAuthenticated) {
    // Redirect to logout page (absolute URL)
    const logoutUrl = new URL(LOGOUT_URL);
    logoutUrl.searchParams.set('redirect', `/seo-analyzer${pathname}`);

    console.log('[Auth] Unauthorized access to:', pathname, '- Redirecting to:', logoutUrl.toString());

    return NextResponse.redirect(logoutUrl);
  }

  console.log('[Auth] Authenticated, allowing access to:', pathname);

  // User is authenticated, allow request
  return NextResponse.next();
}

// Configure which paths use this middleware
export const config = {
  matcher: [
    /*
     * Match all request paths including root:
     * - Match root path /
     * - Match all subpaths except _next/static, _next/image, favicon.ico
     */
    '/',
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
