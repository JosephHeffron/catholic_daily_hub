import { withSerwist } from '@serwist/turbopack'

const isDev = process.env.NODE_ENV !== 'production'

// 'unsafe-eval' is only needed by the dev server (React Refresh), never in production.
const csp = `
default-src 'self';
script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''};
style-src 'self' 'unsafe-inline';
img-src 'self' blob: data: https:;
font-src 'self' data:;
connect-src 'self' https:;
frame-ancestors 'none';
base-uri 'self';
form-action 'self';
`
  .replace(/\s*\n\s*/g, " ")
  .trim()

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Exact hosts only: a wildcard lets anyone use the image optimizer as an open proxy.
  // Sacred art (lib/utils/art.ts) comes from Wikimedia Commons. It is rendered unoptimized,
  // so the visitor's browser loads Wikimedia's own thumbnail; this keeps the optimizer
  // limited to that host if it is ever used.
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'upload.wikimedia.org', pathname: '/wikipedia/commons/**' }],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
        ],
      },
      {
        // Browsers check for a new service worker on each visit; never let a CDN serve a stale one.
        source: '/serwist/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }],
      },
    ]
  },
}

// withSerwist keeps esbuild out of the server bundle; it builds the service worker.
export default withSerwist(nextConfig)
