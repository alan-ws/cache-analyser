/**
 * Runtime wrapper for instrumented cache functions
 * This code is injected by the AST transformer and runs in the Next.js runtime
 */

import { cacheLogger } from './logger'
import { generateCacheKey } from './cache-key'
import type { CacheDebugContext } from './types'

/**
 * Track cache key usage to detect effectiveness
 */
const keyExecutionCount = new Map<string, number>()
const keyDurations = new Map<string, number[]>() // Track all durations for each key
const functionCallCount = new Map<string, number>() // Track total calls per function

/**
 * Wraps a cached function with debugging instrumentation
 * This is injected by our AST transformer
 */
export async function withCacheDebug<T>(
  context: CacheDebugContext,
  fn: () => Promise<T>
): Promise<T> {
  const { fnName, cacheKind, location, args } = context

  // Generate cache key
  const cacheKey = generateCacheKey(fnName, args, cacheKind)

  // Track how many times this key has been executed
  const executionCount = (keyExecutionCount.get(cacheKey) || 0) + 1
  keyExecutionCount.set(cacheKey, executionCount)

  // Track total function calls
  const fnCallCount = (functionCallCount.get(fnName) || 0) + 1
  functionCallCount.set(fnName, fnCallCount)

  const startTime = performance.now()

  try {
    // Execute the cached function
    const result = await fn()

    const duration = performance.now() - startTime

    // Track duration history for this key
    const durations = keyDurations.get(cacheKey) || []
    durations.push(duration)
    keyDurations.set(cacheKey, durations)

    // Calculate duration comparison
    const firstDuration = durations[0]
    const durationDelta = durations.length > 1 ? duration - firstDuration : undefined

    cacheLogger.log({
      type: 'execution',
      fnName,
      cacheKey,
      cacheKind,
      location,
      timestamp: Date.now(),
      duration,
      executionCount, // How many times this specific key has been seen
      totalKeys: keyExecutionCount.size, // Total unique keys across all functions
      firstDuration, // Duration of first execution for this key
      durationDelta, // Difference from first execution
      fnCallCount, // Total calls to this function
    })

    return result
  } catch (error) {
    const duration = performance.now() - startTime

    cacheLogger.log({
      type: 'error',
      fnName,
      cacheKey,
      cacheKind,
      location,
      timestamp: Date.now(),
      duration,
      error: error instanceof Error ? error.message : String(error),
    })

    throw error
  }
}

/**
 * Get summary stats for all tracked functions
 */
export function getCacheSummary() {
  const summary: Record<string, {
    totalCalls: number
    uniqueKeys: number
    multipleExecutions: number
    avgDuration: number
  }> = {}

  // Group by function name
  for (const [key, count] of keyExecutionCount.entries()) {
    const fnName = key.split(':')[0]
    if (!summary[fnName]) {
      summary[fnName] = {
        totalCalls: functionCallCount.get(fnName) || 0,
        uniqueKeys: 0,
        multipleExecutions: 0,
        avgDuration: 0,
      }
    }

    summary[fnName].uniqueKeys++
    if (count > 1) {
      summary[fnName].multipleExecutions++
    }

    // Calculate average duration for this function
    const durations = keyDurations.get(key) || []
    const total = durations.reduce((sum, d) => sum + d, 0)
    summary[fnName].avgDuration = total / durations.length
  }

  return summary
}

/**
 * Track dynamic API usage that might violate cache rules
 * This is called by our transformer when it detects cookies(), headers(), etc.
 */
export function trackDynamicAPI(
  apiName: 'cookies' | 'headers' | 'connection' | 'draftMode',
  location: string
): void {
  // Check if we're currently inside a cached function
  // This would require maintaining a call stack, which adds complexity
  // For MVP, we just log the dynamic API usage
  if (process.env.NODE_ENV === 'development') {
    console.debug(`[Cache Debug] Dynamic API called: ${apiName}() at ${location}`)
  }
}

/**
 * Detect if we're in a dynamic context (after calling cookies/headers/etc)
 * This is more complex and would require maintaining execution context
 * For now, this is a placeholder for future enhancement
 */
export function checkDynamicContext(fnName: string, cacheKind: string, location: string): void {
  // TODO: Implement dynamic context tracking
  // This requires maintaining a call stack of functions and checking if
  // any parent function has called cookies(), headers(), etc.
  //
  // For MVP, users should rely on the static analyzer for this check
}
