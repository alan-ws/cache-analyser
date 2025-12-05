/**
 * Runtime debugging types for Next.js cache instrumentation
 * Used in preview/development environments to provide detailed cache insights
 */

export type CacheEventType = 'execution' | 'error' | 'violation'

export interface CacheEvent {
  type: CacheEventType
  fnName: string
  cacheKey: string
  cacheKind: 'default' | 'private' | 'remote' | string
  location: string // file:line
  timestamp: number
  duration?: number // ms
  executionCount?: number // How many times this specific key has been executed
  totalKeys?: number // Total unique keys seen across all functions
  firstDuration?: number // Duration of first execution for this key
  durationDelta?: number // Difference from first execution (for cache effectiveness)
  fnCallCount?: number // Total number of calls to this function
  error?: string
  violation?: {
    rule: string
    message: string
  }
  args?: any[] // Function arguments (for debugging)
}

export interface CacheDebugContext {
  fnName: string
  cacheKey: string
  cacheKind: string
  location: string
  startTime: number
  args: any[]
}

export interface CacheDebugOptions {
  enabled?: boolean
  logToConsole?: boolean
  captureStackTraces?: boolean
  captureArguments?: boolean
  filterPattern?: RegExp
  maxEvents?: number // Prevent memory leaks in long-running preview environments
}

export interface CacheStats {
  totalCalls: number
  hits: number
  misses: number
  errors: number
  violations: number
  avgDuration: number
  byFunction: Map<string, {
    calls: number
    hits: number
    misses: number
    avgDuration: number
  }>
}
