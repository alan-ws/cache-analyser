/**
 * Runtime debugging utilities for Next.js cache instrumentation
 * These are injected into your Next.js app during development/preview
 *
 * NOTE: This module is safe for browser/server runtime - it does NOT include
 * the transformer (which uses oxc-parser and is build-time only)
 */

export { withCacheDebug, trackDynamicAPI, checkDynamicContext, getCacheSummary } from './wrapper'
export { cacheLogger, CacheLogger } from './logger'
export { generateCacheKey, formatCacheKey } from './cache-key'
// DO NOT export transformCacheDirectives - it's build-time only (uses oxc-parser)
export type {
  CacheEvent,
  CacheEventType,
  CacheDebugContext,
  CacheDebugOptions,
  CacheStats,
} from './types'
