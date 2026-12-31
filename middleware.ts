import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { fenceHeaders } from '@/lib/fence/server/frames'
import { INTERNAL_MARKER_COOKIE, MARKER_DAYS, OPS_COOKIE, opsCookie, opsUnlocked, signInternalMarker, verifyInternalMarker, verifyOpsSession } from '@/lib/ops/session'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const hostname = request.headers.get('host') || ''
  
  // Debug: log hostname in development
  if (process.env.NODE_ENV === 'development') {
    console.log('[Middleware] Hostname:', hostname, 'Pathname:', pathname)
  }

  // Skip middleware for static assets and Next.js internals
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/robots.txt') ||
    pathname.startsWith('/sitemap') ||
    pathname.match(/\.(ico|png|jpg|jpeg|svg|gif|webp|woff|woff2|ttf|eot)$/)
  ) {
    return NextResponse.next()
  }

  // The ops pages need a login. Their data is checked again on the server, this only shows the login page in time.
  if (pathname === '/preview' || pathname.startsWith('/preview/')) {
    const signedIn = opsUnlocked() || await verifyOpsSession(request.cookies.get(OPS_COOKIE)?.value)
    if (!signedIn && pathname !== '/preview/login' && ['GET', 'HEAD'].includes(request.method)) {
      const next = request.nextUrl.clone()
      next.searchParams.delete('key')
      const login = request.nextUrl.clone()
      login.pathname = '/preview/login'
      login.search = pathname === '/preview' ? '' : `?next=${encodeURIComponent(pathname + next.search)}`
      return NextResponse.redirect(login)
    }
    const response = NextResponse.next()
    // Keeps our own visits out of the preview numbers.
    if (signedIn && !(await verifyInternalMarker(request.cookies.get(INTERNAL_MARKER_COOKIE)?.value))) {
      response.cookies.set(INTERNAL_MARKER_COOKIE, await signInternalMarker(), opsCookie(hostname, MARKER_DAYS))
    }
    return response
  }

  const fence = await fenceHeaders(pathname)
  if (fence) {
    const response = NextResponse.next()
    for (const [name, value] of Object.entries(fence)) response.headers.set(name, value)
    return response
  }

  // Handle ops. subdomain - ensure routes work correctly
  if (hostname.startsWith('ops.') || hostname.includes('ops.elevaris.app')) {
    // If visiting root of ops subdomain, redirect to /preview
    if (pathname === '/') {
      const url = request.nextUrl.clone()
      url.pathname = '/preview'
      return NextResponse.redirect(url)
    }
    // For other paths, pass through - the (ops) route group will handle it
    return NextResponse.next()
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (images, etc.)
     */
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|eot)).*)',
  ],
}


