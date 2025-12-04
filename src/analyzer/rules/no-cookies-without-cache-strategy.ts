import type { Rule, Issue, VisitorContext, CacheKind } from '../../types'

/**
 * Rule: no-cookies-without-cache-strategy
 *
 * Detects when cookies(), headers(), or draftMode() are used without
 * a proper caching strategy.
 *
 * Anti-pattern from enterprise-commerce:
 * ```typescript
 * export async function getCart(): Promise<Cart | undefined> {
 *   const cartId = (await cookies()).get("shopify_cartId")?.value;
 *   // No "use cache" directive! Runs on every request
 *   const data = await shopifyFetch({...});
 * }
 * ```
 *
 * Solutions:
 * 1. Use "use cache: private" with Suspense boundary
 * 2. Use connection() to explicitly mark as dynamic
 * 3. Document why no caching is needed
 */
export class NoCookiesWithoutCacheStrategyRule implements Rule {
  name = 'no-cookies-without-cache-strategy'

  check(
    node: any,
    context: VisitorContext,
    cacheKind: CacheKind
  ): Issue | null {
    // This rule runs at the function level, not cache directive level
    // We need to detect functions that:
    // 1. Call cookies/headers/draftMode
    // 2. Don't have any cache directive
    //
    // Since the visitor only calls rules when it finds cache directives,
    // we'll implement this as a separate visitor pattern.
    // For now, return null and implement in a post-processing step.
    return null
  }

  /**
   * Check if a function uses dynamic APIs without cache strategy
   * This should be called during function traversal
   */
  checkFunction(
    functionNode: any,
    context: VisitorContext,
    hasCacheDirective: boolean
  ): Issue | null {
    // If function has cache directive, it's fine
    if (hasCacheDirective) {
      return null
    }

    // Check if function body calls cookies(), headers(), or draftMode()
    const hasDynamicCall = this.functionCallsDynamicAPI(functionNode)

    if (!hasDynamicCall) {
      return null
    }

    // Found function using dynamic APIs without cache strategy
    return {
      rule: this.name,
      severity: 'warning',
      message: 'Function uses cookies(), headers(), or draftMode() without a caching strategy',
      suggestion: [
        'Option 1: Add "use cache: private" + wrap in <Suspense>',
        'Option 2: Add connection() to mark as dynamic',
        'Option 3: Add comment explaining why no cache is needed',
      ].join('\n'),
      location: {
        file: context.filename,
        line: context.getLineNumber?.(functionNode) || 1,
        column: 0,
      },
      autoFixable: false,
    }
  }

  private functionCallsDynamicAPI(functionNode: any): boolean {
    // Traverse function body looking for cookies(), headers(), draftMode()
    const dynamicAPIs = ['cookies', 'headers', 'draftMode', 'connection']

    const checkNode = (node: any): boolean => {
      if (!node || typeof node !== 'object') return false

      // Check if this is a call to dynamic API
      if (
        node.type === 'CallExpression' &&
        node.callee?.type === 'Identifier' &&
        dynamicAPIs.includes(node.callee.name)
      ) {
        return true
      }

      // Recursively check children
      for (const key of Object.keys(node)) {
        const value = node[key]
        if (Array.isArray(value)) {
          for (const item of value) {
            if (checkNode(item)) return true
          }
        } else if (value && typeof value === 'object') {
          if (checkNode(value)) return true
        }
      }

      return false
    }

    return checkNode(functionNode.body)
  }
}
