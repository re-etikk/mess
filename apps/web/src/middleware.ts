import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_GATE_COOKIE, verifyAdminGateToken } from '@/lib/admin-gate-edge';

function withPrivateNoStoreHeaders(res: NextResponse): NextResponse {
  res.headers.set('Cache-Control', 'private, no-store, max-age=0, must-revalidate');
  res.headers.set('Pragma', 'no-cache');
  res.headers.set('Expires', '0');
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return res;
}

function isLocalHostname(host: string): boolean {
  const clean = host.split(':')[0].trim().toLowerCase();
  return clean === 'localhost' || clean === '127.0.0.1' || clean === '[::1]';
}

function needsHttpsRedirect(req: NextRequest): boolean {
  if (process.env.NODE_ENV !== 'production') return false;
  const host = req.headers.get('host') || req.nextUrl.host || '';
  if (!host || isLocalHostname(host)) return false;
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0].trim().toLowerCase();
  if (proto === 'http') return true;
  if (!proto && req.nextUrl.protocol === 'http:') return true;
  return false;
}

export async function middleware(req: NextRequest) {
  if (needsHttpsRedirect(req)) {
    const httpsUrl = req.nextUrl.clone();
    httpsUrl.protocol = 'https:';
    httpsUrl.port = '';
    return NextResponse.redirect(httpsUrl, 308);
  }

  const { pathname, search } = req.nextUrl;

  if (
    pathname === '/admin/login' ||
    pathname.startsWith('/admin/login/') ||
    pathname === '/api/admin/auth/login' ||
    pathname === '/api/admin/auth/logout'
  ) {
    return withPrivateNoStoreHeaders(NextResponse.next());
  }

  const isPrivateWorkspace =
    pathname.startsWith('/customer/dashboard') ||
    pathname.startsWith('/provider/portal') ||
    pathname.startsWith('/rider/portal') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/customer') ||
    pathname.startsWith('/api/provider') ||
    pathname.startsWith('/api/user') ||
    pathname.startsWith('/api/subscriptions') ||
    pathname.startsWith('/api/notifications') ||
    pathname.startsWith('/api/invoices') ||
    pathname.startsWith('/api/chat');

  const isAdminApi = pathname.startsWith('/api/admin');
  const isAdminPage = pathname === '/admin' || pathname.startsWith('/admin/');
  if (!isAdminApi && !isAdminPage) {
    return isPrivateWorkspace ? withPrivateNoStoreHeaders(NextResponse.next()) : NextResponse.next();
  }

  // Allow server-to-server Bearer calls to proceed into route handlers, which enforce secret/JWT checks.
  const authHeader = req.headers.get('authorization');
  if (isAdminApi && authHeader?.startsWith('Bearer ') && authHeader.slice(7).trim().length > 0) {
    return withPrivateNoStoreHeaders(NextResponse.next());
  }

  const gateToken = req.cookies.get(ADMIN_GATE_COOKIE)?.value;
  const verified = await verifyAdminGateToken(gateToken);

  if (!verified) {
    if (isAdminApi) {
      return withPrivateNoStoreHeaders(
        NextResponse.json(
          {
            success: false,
            error: 'Admin portal authentication required. Please sign in at /admin/login.',
          },
          { status: 401 }
        )
      );
    }

    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = '/admin/login';
    const nextPath = pathname === '/admin' ? '/admin/console' : `${pathname}${search || ''}`;
    loginUrl.search = `?next=${encodeURIComponent(nextPath)}`;

    const redirectRes = NextResponse.redirect(loginUrl);
    if (gateToken) {
      redirectRes.cookies.set(ADMIN_GATE_COOKIE, '', {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 0,
      });
    }
    return withPrivateNoStoreHeaders(redirectRes);
  }

  return withPrivateNoStoreHeaders(NextResponse.next());
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|brand/|sw.js).*)'],
};
