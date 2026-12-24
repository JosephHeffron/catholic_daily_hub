// The service worker, bundled by Serwist (app/serwist/[path]/route.ts) and served at
// /serwist/sw.js. Type-checked on its own with sw/tsconfig.json (WebWorker lib).
import { defaultCache } from '@serwist/turbopack/worker'
import type { PrecacheEntry, SerwistGlobalConfig } from 'serwist'
import { NetworkOnly, Serwist } from 'serwist'

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined
  }
}

declare const self: ServiceWorkerGlobalScope

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  // Pages are network-first: a visitor sees today's content when online, and the
  // last copy of a page they opened when offline.
  // Account answers come first and are never stored, or the next person on a shared computer
  // could read them after a sign-out (defaultCache keeps every other GET /api/ answer).
  runtimeCaching: [
    {
      matcher: ({ sameOrigin, url }) =>
        sameOrigin && /^\/api\/(account|owner)(\/|$)/.test(url.pathname),
      handler: new NetworkOnly(),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: '/offline',
        matcher({ request }) {
          return request.destination === 'document'
        },
      },
    ],
  },
})

serwist.addEventListeners()
