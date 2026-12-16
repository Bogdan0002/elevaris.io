import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import {
  INTERNAL_MARKER_COOKIE,
  opsKeyMatches,
  signInternalMarker,
  signOpsSession,
  verifyInternalMarker,
  verifyOpsSession,
} from '@/lib/ops/session'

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

  const opsRoute = pathname.startsWith('/preview') || hostname.startsWith('ops.') || hostname.includes('ops.elevaris.app')
  if (opsRoute) {
    const key = request.nextUrl.searchParams.get('key')
    const cookie = request.cookies.get('elevaris_ops')?.value
    const validCookie = await verifyOpsSession(cookie)
    const keyMatches = opsKeyMatches(key)
    const response = NextResponse.next()
    if ((validCookie || keyMatches) && !(await verifyInternalMarker(request.cookies.get(INTERNAL_MARKER_COOKIE)?.value))) {
      response.cookies.set(INTERNAL_MARKER_COOKIE, await signInternalMarker(), {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 180,
        // Shared with elevaris.app so previews and /api/checkout can recognise the operator's browser.
        domain: hostname.split(':')[0].endsWith('elevaris.app') ? '.elevaris.app' : undefined,
      })
    }
    if (!validCookie && keyMatches) {
      // Scope to /preview so ops auth is not sent to /api/preview-events or /p/*
      // (same-site ops cookie was silently dropping prospect funnel counts).
      const token = await signOpsSession()
      // Clear any legacy path=/ ops cookie that would still be sent to /api/*
      response.cookies.set('elevaris_ops', '', {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 0,
      })
      response.cookies.set('elevaris_ops', token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/preview',
        maxAge: 60 * 60 * 24 * 14,
      })
    }
    const opsRootRedirect = pathname === '/' && (hostname.startsWith('ops.') || hostname.includes('ops.elevaris.app'))
    if (response.cookies.getAll().length && !opsRootRedirect) return response
  }

  // Handle ops. subdomain - ensure routes work correctly
  if (hostname.startsWith('ops.') || hostname.includes('ops.elevaris.app')) {
    // If visiting root of ops subdomain, redirect to /preview (preserve query params)
    if (pathname === '/') {
      const url = request.nextUrl.clone()
      url.pathname = '/preview'
      // Preserve query parameters (like ?key=...)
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


