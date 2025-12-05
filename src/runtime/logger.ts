/**
 * Runtime cache event logger
 * Captures and stores cache events for debugging in preview environments
 */

import type { CacheEvent, CacheDebugOptions, CacheStats } from './types'
import { cacheReporter } from './reporter'

class CacheLogger {
  private events: CacheEvent[] = []
  private options: Required<CacheDebugOptions>
  private stats: CacheStats = {
    totalCalls: 0,
    hits: 0,
    misses: 0,
    errors: 0,
    violations: 0,
    avgDuration: 0,
    byFunction: new Map(),
  }

  constructor(options: CacheDebugOptions = {}) {
    this.options = {
      // Enable in development OR when CACHE_DEBUG env var is set (for production/preview)
      enabled: options.enabled ?? (process.env.NODE_ENV === 'development' || process.env.CACHE_DEBUG === 'true'),
      logToConsole: options.logToConsole ?? true,
      captureStackTraces: options.captureStackTraces ?? false,
      captureArguments: options.captureArguments ?? true,
      filterPattern: options.filterPattern ?? /.*/,
      maxEvents: options.maxEvents ?? 1000,
    }
  }

  log(event: CacheEvent): void {
    if (!this.options.enabled) return
    if (!this.options.filterPattern.test(event.fnName)) return

    // Store event
    this.events.push(event)
    if (this.events.length > this.options.maxEvents) {
      this.events.shift() // FIFO: remove oldest
    }

    // Update stats
    this.updateStats(event)

    // Console output
    if (this.options.logToConsole) {
      this.logToConsole(event)
    }
  }

  private updateStats(event: CacheEvent): void {
    this.stats.totalCalls++

    switch (event.type) {
      case 'execution':
        // Count as hit if execution count > 1 (key seen before)
        if (event.executionCount && event.executionCount > 1) {
          this.stats.hits++
        } else {
          this.stats.misses++
        }
        break
      case 'error':
        this.stats.errors++
        break
      case 'violation':
        this.stats.violations++
        break
    }

    if (event.duration) {
      const totalDuration = this.stats.avgDuration * (this.stats.totalCalls - 1)
      this.stats.avgDuration = (totalDuration + event.duration) / this.stats.totalCalls
    }

    // Per-function stats
    if (!this.stats.byFunction.has(event.fnName)) {
      this.stats.byFunction.set(event.fnName, {
        calls: 0,
        hits: 0,
        misses: 0,
        avgDuration: 0,
      })
    }

    const fnStats = this.stats.byFunction.get(event.fnName)!
    fnStats.calls++
    if (event.type === 'execution') {
      if (event.executionCount && event.executionCount > 1) {
        fnStats.hits++
      } else {
        fnStats.misses++
      }
    }
    if (event.duration) {
      const fnTotalDuration = fnStats.avgDuration * (fnStats.calls - 1)
      fnStats.avgDuration = (fnTotalDuration + event.duration) / fnStats.calls
    }
  }

  private logToConsole(event: CacheEvent): void {
    // Use colored reporter for beautiful console output
    cacheReporter.logEvent(event)
  }

  getEvents(): CacheEvent[] {
    return [...this.events]
  }

  getStats(): CacheStats {
    return {
      ...this.stats,
      byFunction: new Map(this.stats.byFunction),
    }
  }

  clear(): void {
    this.events = []
    this.stats = {
      totalCalls: 0,
      hits: 0,
      misses: 0,
      errors: 0,
      violations: 0,
      avgDuration: 0,
      byFunction: new Map(),
    }
  }
}

// Global singleton instance
export const cacheLogger = new CacheLogger()

// Export for testing/custom instances
export { CacheLogger }
