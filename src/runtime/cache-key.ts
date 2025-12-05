/**
 * Cache key generation utilities
 * Mimics Next.js's internal cache key computation for debugging
 */

import { createHash } from 'crypto'

/**
 * Generate a stable cache key from function name and arguments
 * This approximates how Next.js generates cache keys internally
 */
export function generateCacheKey(
  fnName: string,
  args: any[],
  cacheKind: string = 'default'
): string {
  const serialized = serializeArguments(args)
  const hash = createHash('sha256')
    .update(`${fnName}:${cacheKind}:${serialized}`)
    .digest('hex')
    .slice(0, 16) // Use first 16 chars for readability

  return `${fnName}:${hash}`
}

/**
 * Serialize function arguments to a stable string representation
 * Handles common types: primitives, objects, arrays, Dates, etc.
 */
function serializeArguments(args: any[]): string {
  if (args.length === 0) return ''

  try {
    return JSON.stringify(args, (key, value) => {
      // Handle special types
      if (value instanceof Date) {
        return `__Date:${value.toISOString()}`
      }
      if (value instanceof RegExp) {
        return `__RegExp:${value.toString()}`
      }
      if (value instanceof Error) {
        return `__Error:${value.message}`
      }
      if (typeof value === 'function') {
        return `__Function:${value.name || 'anonymous'}`
      }
      if (typeof value === 'undefined') {
        return '__undefined'
      }
      if (typeof value === 'symbol') {
        return `__Symbol:${value.toString()}`
      }
      if (value === null) {
        return null
      }

      // Handle circular references
      if (typeof value === 'object') {
        try {
          JSON.stringify(value)
        } catch (e) {
          return '__Circular'
        }
      }

      return value
    })
  } catch (error) {
    // Fallback to simple string representation
    return args
      .map((arg) => {
        if (arg === null) return 'null'
        if (arg === undefined) return 'undefined'
        if (typeof arg === 'object') return '[object]'
        return String(arg)
      })
      .join(',')
  }
}

/**
 * Format cache key for display in logs
 */
export function formatCacheKey(cacheKey: string): string {
  const [fnName, hash] = cacheKey.split(':')
  return `${fnName}:${hash || 'no-hash'}`
}
