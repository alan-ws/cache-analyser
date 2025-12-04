import type { Rule, Issue, VisitorContext, CacheKind } from '../../types'

/**
 * Rule: "use cache" (default) will not work in dynamic context
 *
 * Dynamic context means after calling:
 * - cookies()
 * - headers()
 * - connection()
 *
 * Solution: Use "use cache: private" or "use cache: remote"
 */
export class NoCacheInDynamicContextRule implements Rule {
  name = 'no-cache-in-dynamic-context'

  check(
    node: any,
    context: VisitorContext,
    cacheKind: CacheKind
  ): Issue | null {
    // Only check "use cache" (default), not remote or private
    if (cacheKind !== 'default') {
      return null
    }

    // Check if we're in dynamic context
    if (!context.isInDynamicContext) {
      return null
    }

    return {
      rule: this.name,
      severity: 'error',
      message:
        '"use cache" will not work in dynamic context (after cookies(), headers(), or connection())',
      suggestion:
        'Use "use cache: private" for user-specific data, or "use cache: remote" for shared data',
      location: {
        file: context.filename,
        line: node.loc?.start?.line || 0,
        column: node.loc?.start?.column || 0,
      },
      autoFixable: true,
      fix: () => this.generateFix(context),
    }
  }

  private generateFix(context: VisitorContext): string {
    // Heuristic: if we see cookies/headers, likely user-specific
    // Otherwise, likely shared data that should be remote
    const importsNextHeaders = Array.from(context.imports.values()).some(
      (source) => source === 'next/headers'
    )

    return importsNextHeaders
      ? '"use cache: private"'
      : '"use cache: remote"'
  }
}
