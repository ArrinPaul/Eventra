import { getSessionCookie } from 'better-auth/cookies';
import { NextResponse, type NextRequest } from 'next/server';
import { authServer } from '@/lib/better-auth';
import { can } from '@/lib/permissions';

/** Open to visitors. Everything else needs an account. */
const PUBLIC = [
  /^\/$/,
  /^\/(explore|login|register|forgot-password|reset-password|offline|maintenance)$/,
  /^\/legal\//,
  /^\/events\/[^/]+$/, // the server hides drafts and private events
  /^\/certificates\/verify(\/|$)/,
  /^\/api\/auth\//,
  /^\/api\/health$/,
  /^\/api\/cron\//, // checks CRON_SECRET itself
];

export default async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC.some((route) => route.test(pathname))) return NextResponse.next();

  // The cookie alone proves nothing, so the session is looked up too. No cookie saves that trip.
  const session = getSessionCookie(request) ? await authServer.api.getSession({ headers: request.headers, query: { disableRefresh: true } }) : null;
  if (!session) {
    // A program asked, so a log-in page would be no answer.
    if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Log in first' }, { status: 401 });
    const login = new URL('/login', request.url);
    login.searchParams.set('redirect_url', pathname + search);
    return NextResponse.redirect(login);
  }
  if (/^\/admin(\/|$)/.test(pathname) && !can(session.user.role, 'manage_platform')) return NextResponse.redirect(new URL('/', request.url));

  return NextResponse.next();
}

export const config = {
  // Node, because looking up a session needs the database.
  runtime: 'nodejs',
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};
