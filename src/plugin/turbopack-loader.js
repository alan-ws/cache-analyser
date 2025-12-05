/**
 * Turbopack loader for Next.js cache debugging
 * This loader instruments "use cache" directives during build/dev
 *
 * Usage in next.config.js:
 *
 * module.exports = {
 *   turbopack: {
 *     rules: {
 *       '*.{ts,tsx,js,jsx}': {
 *         loaders: [require.resolve('@lliam.nan/cache-analyser/turbopack-loader')],
 *         as: '*.js',
 *       },
 *     },
 *   },
 * }
 */

// This loader is NOT bundled - it's copied directly to dist/plugin/
// Import transformer directly (NOT from runtime package, since it includes oxc-parser)
const { transformCacheDirectives } = require('../runtime/transformer.js')

module.exports = function cacheDebugLoader(source) {
  const filename = this.resourcePath || ''

  // IMPORTANT: Only process user code, never node_modules or .next
  if (!filename ||
      filename.includes('node_modules') ||
      filename.includes('.next') ||
      filename.includes('next/dist')) {
    return source
  }

  // Only process source TS/TSX files (not generated .js files)
  if (!/\.(tsx?|jsx)$/.test(filename)) {
    return source
  }

  // Quick check: if no "use cache", skip transformation
  if (!source.includes('use cache')) {
    return source
  }

  // Apply transformation
  try {
    const result = transformCacheDirectives(source, filename)

    if (result.modified && process.env.CACHE_DEBUG_VERBOSE) {
      console.log(`[Cache Debug] Instrumented: ${filename}`)
    }

    // Return transformed TypeScript code
    // Turbopack will handle TS→JS compilation in the next step
    return result.code
  } catch (error) {
    console.error(`[Cache Debug] Failed to transform ${filename}:`, error)
    return source
  }
}
