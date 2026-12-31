// Lets Node run the TypeScript here with the site's own code (`@/lib/...`, no file extensions):
//
//   node --import ./scripts/times/register.mjs scripts/times/<script>.ts
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))

registerHooks({
  resolve(specifier, context, next) {
    let path = null
    if (specifier.startsWith('@/')) path = ROOT + specifier.slice(2)
    else if (specifier.startsWith('.') && context.parentURL?.startsWith('file:'))
      path = fileURLToPath(new URL(specifier, context.parentURL))
    else if (/^file:.*\.ts$/.test(specifier)) path = fileURLToPath(specifier)
    if (path === null || path.includes('/node_modules/')) return next(specifier, context)
    const file = [path, `${path}.ts`].find((f) => /\.\w+$/.test(f) && existsSync(f))
    if (!file) return next(specifier, context)
    const attributes = file.endsWith('.json') ? { type: 'json' } : {}
    const format = file.endsWith('.ts') ? 'module-typescript' : undefined
    const url = pathToFileURL(file).href
    return { url, format, importAttributes: attributes, shortCircuit: true }
  },
})
