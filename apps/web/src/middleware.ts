import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_GATE_COOKIE, verifyAdminGateToken } from '@/lib/admin-gate-edge';

function withNoStoreHeaders(res: NextResponse): NextResponse {
  res.headers.set('Cache-Control', 'private, no-store, max-age=0, must-revalidate');
  res.headers.set('Pragma', 'no-cache');
  res.headers.set('Expires', '0');
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (
    pathname === '/admin/login' ||
    pathname.startsWith('/admin/login/') ||
    pathname === '/api/admin/auth/login' ||
    pathname === '/api/admin/auth/logout'
  ) {
    return withNoStoreHeaders(NextResponse.next());
  }

  const isAdminApi = pathname.startsWith('/api/admin');
  const isAdminPage = pathname === '/admin' || pathname.startsWith('/admin/');
  if (!isAdminApi && !isAdminPage) {
    return NextResponse.next();
  }

  // Allow server-to-server Bearer calls to proceed into route handlers, which enforce secret/JWT checks.
  const authHeader = req.headers.get('authorization');
  if (isAdminApi && authHeader?.startsWith('Bearer ') && authHeader.slice(7).trim().length > 0) {
    return withNoStoreHeaders(NextResponse.next());
  }

  const gateToken = req.cookies.get(ADMIN_GATE_COOKIE)?.value;
  const verified = await verifyAdminGateToken(gateToken);

  if (!verified) {
    if (isAdminApi) {
      return withNoStoreHeaders(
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
    return withNoStoreHeaders(redirectRes);
  }

  return withNoStoreHeaders(NextResponse.next());
}

export const config = {
  matcher: ['/admin', '/admin/:path*', '/api/admin/:path*'],
};
