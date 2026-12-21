import { randomUUID } from 'node:crypto'
import { createSerwistRoute } from '@serwist/turbopack'

// A new revision for every deployment, so the offline page is re-fetched after an update.
const revision = process.env.VERCEL_GIT_COMMIT_SHA ?? randomUUID()

// Builds sw/sw.ts with esbuild and serves it (and its source map) under /serwist/.
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute(
  {
    swSrc: 'sw/sw.ts',
    additionalPrecacheEntries: [{ url: '/offline', revision }],
    useNativeEsbuild: true,
  },
)
