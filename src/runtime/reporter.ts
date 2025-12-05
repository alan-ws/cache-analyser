/**
 * Colored console reporter for cache debugging
 * Formats cache events with colors and structure for dev/preview environments
 */

import chalk from 'chalk'
import type { CacheEvent, CacheStats } from './types'

export class CacheReporter {
  private startTime: number = Date.now()
  private recentLogs = new Map<string, number>() // dedupe: key -> timestamp
  private dedupeWindow = 100 // ms

  /**
   * Format and log a cache event with colors
   */
  logEvent(event: CacheEvent): void {
    // Deduplicate: skip if we logged this exact event recently (RSC renders multiple times)
    const logKey = `${event.fnName}:${event.type}:${event.cacheKey}`
    const lastLogged = this.recentLogs.get(logKey)
    if (lastLogged && event.timestamp - lastLogged < this.dedupeWindow) {
      return // Skip duplicate
    }
    this.recentLogs.set(logKey, event.timestamp)

    // Clean up old entries periodically
    if (this.recentLogs.size > 100) {
      const cutoff = event.timestamp - this.dedupeWindow * 2
      for (const [key, timestamp] of this.recentLogs.entries()) {
        if (timestamp < cutoff) {
          this.recentLogs.delete(key)
        }
      }
    }

    const timestamp = this.formatTimestamp(event.timestamp)
    const icon = this.getEventIcon(event.type)
    const color = this.getEventColor(event.type)

    // Main event line with distinctive prefix to avoid Next.js interception
    const eventLine = [
      chalk.bold.magenta('[CA]'), // Cache Analyzer prefix
      chalk.gray(timestamp),
      color(icon),
      chalk.cyan(event.fnName),
      chalk.gray(`(${event.cacheKind})`),
      chalk.dim(event.location),
    ].join(' ')

    console.log(eventLine)

    // Cache key (truncated for readability)
    const truncatedKey = this.truncateKey(event.cacheKey)
    console.log(chalk.gray(`     └─ key: ${truncatedKey}`))

    // Execution count (indicates cache effectiveness)
    if (event.executionCount !== undefined) {
      // Warn if same key executing multiple times (cache not working)
      if (event.executionCount > 1) {
        console.log(chalk.red(`     └─ ⚠️  execution #${event.executionCount} - SAME KEY EXECUTING AGAIN!`))
        console.log(chalk.red(`        Cache may not be working for this function`))

        // Show duration comparison to detect if cache is helping
        if (event.durationDelta !== undefined && event.firstDuration !== undefined) {
          const deltaPercent = (event.durationDelta / event.firstDuration) * 100
          if (Math.abs(deltaPercent) < 10) {
            // Duration is similar - cache definitely not working
            console.log(chalk.red(`        First: ${event.firstDuration.toFixed(2)}ms, Now: ${event.duration?.toFixed(2)}ms (${deltaPercent > 0 ? '+' : ''}${deltaPercent.toFixed(0)}%)`))
            console.log(chalk.red(`        ⚠️  No speed improvement - cache is NOT working!`))
          } else {
            console.log(chalk.yellow(`        First: ${event.firstDuration.toFixed(2)}ms, Now: ${event.duration?.toFixed(2)}ms (${deltaPercent > 0 ? '+' : ''}${deltaPercent.toFixed(0)}%)`))
          }
        }
      } else {
        const countLabel = 'first execution'
        console.log(chalk.gray(`     └─ ${countLabel}`))
      }

      // Warn if only called once (caching provides no benefit)
      if (event.fnCallCount === 1 && event.executionCount === 1) {
        console.log(chalk.yellow(`     └─ ⚠️  Function called only once - caching provides no benefit`))
      }

      // Warn about high cardinality
      if (event.totalKeys && event.totalKeys > 50) {
        console.log(chalk.yellow(`     └─ ⚠️  ${event.totalKeys} unique keys - cache may be ineffective`))
      } else if (event.totalKeys) {
        console.log(chalk.gray(`     └─ ${event.totalKeys} unique keys tracked`))
      }
    }

    // Duration (if available)
    if (event.duration !== undefined) {
      const durationColor = this.getDurationColor(event.duration)
      console.log(durationColor(`     └─ duration: ${event.duration.toFixed(2)}ms`))
    }

    // Violation details
    if (event.violation) {
      console.log(chalk.yellow(`     └─ ⚠️  ${event.violation.rule}`))
      console.log(chalk.yellow(`        ${event.violation.message}`))
    }

    // Error details
    if (event.error) {
      console.log(chalk.red(`     └─ ❌ ${event.error}`))
    }

    console.log('') // Empty line for spacing
  }

  /**
   * Log cache statistics summary
   */
  logStats(stats: CacheStats): void {
    console.log('\n' + chalk.bold.blue('━━━ Cache Statistics ━━━'))
    console.log('')

    // Overall stats
    const hitRate = stats.totalCalls > 0
      ? ((stats.hits / stats.totalCalls) * 100).toFixed(1)
      : '0.0'

    console.log(chalk.bold('Overall:'))
    console.log(`  Total calls:  ${chalk.cyan(stats.totalCalls)}`)
    console.log(`  Cache hits:   ${chalk.green(stats.hits)}`)
    console.log(`  Cache misses: ${chalk.yellow(stats.misses)}`)
    console.log(`  Errors:       ${chalk.red(stats.errors)}`)
    console.log(`  Violations:   ${chalk.magenta(stats.violations)}`)
    console.log(`  Hit rate:     ${chalk.bold(hitRate + '%')}`)
    console.log(`  Avg duration: ${chalk.gray(stats.avgDuration.toFixed(2) + 'ms')}`)
    console.log('')

    // Per-function breakdown
    if (stats.byFunction.size > 0) {
      console.log(chalk.bold('By Function:'))

      const sortedFunctions = Array.from(stats.byFunction.entries())
        .sort((a, b) => b[1].calls - a[1].calls)
        .slice(0, 10) // Top 10

      for (const [fnName, fnStats] of sortedFunctions) {
        const fnHitRate = fnStats.calls > 0
          ? ((fnStats.hits / fnStats.calls) * 100).toFixed(1)
          : '0.0'

        console.log(`  ${chalk.cyan(fnName)}`)
        console.log(`    calls: ${fnStats.calls} | hits: ${chalk.green(fnStats.hits)} | misses: ${chalk.yellow(fnStats.misses)} | hit rate: ${fnHitRate}%`)
      }

      if (stats.byFunction.size > 10) {
        console.log(chalk.gray(`  ... and ${stats.byFunction.size - 10} more`))
      }
    }

    console.log('')
  }

  /**
   * Get icon for event type
   */
  private getEventIcon(type: CacheEvent['type']): string {
    switch (type) {
      case 'execution':
        return '▸'
      case 'error':
        return '✗'
      case 'violation':
        return '⚠'
      default:
        return '•'
    }
  }

  /**
   * Get color function for event type
   */
  private getEventColor(type: CacheEvent['type']): typeof chalk.green {
    switch (type) {
      case 'execution':
        return chalk.blue
      case 'error':
        return chalk.red
      case 'violation':
        return chalk.magenta
      default:
        return chalk.gray
    }
  }

  /**
   * Get color for duration (green = fast, yellow = medium, red = slow)
   */
  private getDurationColor(duration: number): typeof chalk.green {
    if (duration < 10) return chalk.green
    if (duration < 100) return chalk.yellow
    return chalk.red
  }

  /**
   * Format timestamp relative to start
   */
  private formatTimestamp(timestamp: number): string {
    const elapsed = timestamp - this.startTime
    return `+${(elapsed / 1000).toFixed(3)}s`
  }

  /**
   * Truncate cache key for display
   */
  private truncateKey(key: string): string {
    if (key.length <= 60) return key
    return key.slice(0, 57) + '...'
  }
}

// Singleton instance
export const cacheReporter = new CacheReporter()
