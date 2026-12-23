import { withSerwist } from '@serwist/turbopack'

const isDev = process.env.NODE_ENV !== 'production'

// 'unsafe-eval' is only needed by the dev server (React Refresh), never in production.
// connect-src: the browser calls only our own API, but the service worker fetches Wikimedia's
// images (sacred art) itself, and a worker's fetches count as connections.
// 'unsafe-inline' stays in script-src on purpose: a per-request nonce would make every static page dynamic.
const csp = `
default-src 'self';
script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''};
style-src 'self' 'unsafe-inline';
img-src 'self' blob: data: https:;
font-src 'self' data:;
connect-src 'self' https://upload.wikimedia.org;
frame-ancestors 'none';
base-uri 'self';
form-action 'self';
`
  .replace(/\s*\n\s*/g, ' ')
  .trim()

// The parish embed (/embed/*, lib/embed/today.ts) is the only thing other sites may frame. It
// is plain HTML with one inline style block: no script, font, image or connection at all.
const embedCsp =
  "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors *; base-uri 'none'; form-action 'none'"

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Exact hosts only: a wildcard lets anyone use the image optimizer as an open proxy.
  // Sacred art (lib/utils/art.ts) comes from Wikimedia Commons. It is rendered unoptimized,
  // so the visitor's browser loads Wikimedia's own thumbnail; this keeps the optimizer
  // limited to that host if it is ever used.
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'upload.wikimedia.org', pathname: '/wikipedia/commons/**' },
    ],
  },
  async headers() {
    return [
      {
        // Every page but the embed: never framed.
        source: '/((?!embed/).*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
        ],
      },
      {
        source: '/embed/:path+',
        headers: [
          { key: 'Content-Security-Policy', value: embedCsp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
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
