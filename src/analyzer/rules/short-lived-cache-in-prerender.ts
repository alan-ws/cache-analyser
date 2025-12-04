import type { Rule, Issue, VisitorContext, CacheKind } from '../../types'
import { traverse } from '../../utils/ast-utils'

/**
 * Rule: Short-lived caches become dynamic holes during prerender
 *
 * If cache has:
 * - revalidate: 0
 * - expire < 300 (5 minutes)
 *
 * Then during prerender it becomes a dynamic hole (hanging promise)
 * which defeats the purpose of caching.
 */
export class ShortLivedCacheInPrerenderRule implements Rule {
  name = 'short-lived-cache-in-prerender'

  check(
    node: any,
    context: VisitorContext,
    cacheKind: CacheKind
  ): Issue | null {
    // Find cacheLife() call in the same function
    const cacheLifeConfig = this.findCacheLifeConfig(node)

    if (!cacheLifeConfig) {
      return null // No cacheLife found, use defaults
    }

    const { revalidate, expire } = cacheLifeConfig

    // Check for problematic values
    const hasRevalidateZero = revalidate === 0
    const hasShortExpire = expire !== undefined && expire < 300

    if (!hasRevalidateZero && !hasShortExpire) {
      return null
    }

    let message = 'Short-lived cache will become dynamic hole during prerender'
    if (hasRevalidateZero) {
      message = 'revalidate: 0 will make cache dynamic during prerender'
    } else if (hasShortExpire) {
      message = `expire: ${expire}s (< 5 min) will make cache dynamic during prerender'`
    }

    return {
      rule: this.name,
      severity: 'warning',
      message,
      suggestion:
        'Increase cache lifetime (expire >= 300s) or remove caching entirely',
      location: {
        file: context.filename,
        line: node.loc?.start?.line || 0,
        column: node.loc?.start?.column || 0,
      },
      autoFixable: false, // Requires understanding business logic
    }
  }

  /**
   * Find cacheLife() configuration in the same function scope
   * This is a simplified check - in reality we'd need more sophisticated analysis
   */
  private findCacheLifeConfig(node: any): {
    revalidate?: number
    expire?: number
    stale?: number
  } | null {
    let config: any = null

    // Look for cacheLife() calls in the function body
    // This is a simplified implementation
    traverse(node, {
      CallExpression: (callNode) => {
        if (
          callNode.callee?.name === 'cacheLife' &&
          callNode.arguments?.[0]?.type === 'ObjectExpression'
        ) {
          config = this.extractCacheLifeValues(callNode.arguments[0])
        }
      },
    })

    return config
  }

  private extractCacheLifeValues(objectNode: any): {
    revalidate?: number
    expire?: number
    stale?: number
  } {
    const result: any = {}

    for (const prop of objectNode.properties || []) {
      if (prop.key?.name && prop.value?.type === 'NumericLiteral') {
        const key = prop.key.name
        const value = prop.value.value

        if (['revalidate', 'expire', 'stale'].includes(key)) {
          result[key] = value
        }
      }
    }

    return result
  }
}
