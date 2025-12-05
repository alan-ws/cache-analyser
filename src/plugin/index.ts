/**
 * Next.js config helper for cache debugging
 * Provides withCacheDebug() wrapper for easy integration
 */

import { resolve } from 'path'

// Minimal Next.js config type (avoid full Next.js dependency)
interface NextConfig {
  turbopack?: {
    rules?: Record<string, any>
    [key: string]: any
  }
  [key: string]: any
}

export interface CacheDebugConfig {
  /**
   * Enable cache debugging (default: true in dev/preview, false in production)
   */
  enabled?: boolean

  /**
   * Log verbose information about instrumentation
   */
  verbose?: boolean

  /**
   * File patterns to include (default: all .ts, .tsx, .js, .jsx)
   */
  include?: string[]

  /**
   * File patterns to exclude (default: node_modules, .next, dist)
   */
  exclude?: string[]
}

/**
 * Wraps Next.js config with cache debugging instrumentation
 *
 * @example
 * ```js
 * // next.config.js
 * const { withCacheDebug } = require('@lliam.nan/cache-analyser/plugin')
 *
 * module.exports = withCacheDebug({
 *   // your Next.js config
 * }, {
 *   enabled: true,
 *   verbose: true,
 * })
 * ```
 */
export function withCacheDebug(
  nextConfig: any = {},
  cacheDebugConfig: CacheDebugConfig = {}
): any {
  const {
    enabled = process.env.NODE_ENV !== 'production',
    verbose = false,
    include = ['*.ts', '*.tsx', '*.js', '*.jsx'],
    exclude = ['node_modules/**', '.next/**', 'dist/**'],
  } = cacheDebugConfig

  if (!enabled) {
    return nextConfig
  }

  // Set env vars for loader
  if (verbose) {
    process.env.CACHE_DEBUG_VERBOSE = 'true'
  }

  // Get the Turbopack loader path
  const turbopackLoaderPath = resolve(__dirname, './turbopack-loader.js')

  // Create Turbopack rules
  // IMPORTANT: Use path-relative patterns to avoid matching node_modules
  // NOTE: No "as" field - let Turbopack handle TS→JS compilation after our transform
  const turbopackRules: Record<string, any> = {
    './app/**/*.{ts,tsx}': {
      loaders: [turbopackLoaderPath],
    },
    './lib/**/*.{ts,tsx}': {
      loaders: [turbopackLoaderPath],
    },
    './components/**/*.{ts,tsx}': {
      loaders: [turbopackLoaderPath],
    },
  }

  // Merge with existing Turbopack config
  const existingTurbopack = nextConfig.turbopack || {}
  const existingRules = existingTurbopack.rules || {}

  return {
    ...nextConfig,
    turbopack: {
      ...existingTurbopack,
      rules: {
        ...existingRules,
        ...turbopackRules,
      },
    },
  }
}
