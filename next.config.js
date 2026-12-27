/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ['localhost'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  // AI Chat demos are private. The header also covers answers that aren't pages.
  async headers() {
    return ['/chat/demo/:path*', '/preview/ai-chat/:path*'].map((source) => ({ source, headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }, { key: 'Referrer-Policy', value: 'no-referrer' }] }))
  },
}

module.exports = nextConfig

