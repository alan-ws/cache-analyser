import type { Rule, Issue, VisitorContext, CacheKind } from '../../types'

/**
 * Rule: external-api-needs-remote-cache
 *
 * Detects when external API calls use "use cache" instead of "use cache: remote"
 *
 * Anti-pattern from enterprise-commerce:
 * ```typescript
 * async function getSubcategoryFacets({...}): Promise<CategoryLevel[]> {
 *   "use cache";  // Should be: "use cache: remote"
 *   const response = await client.stores.metadataFacets({...});
 * }
 * ```
 *
 * On Vercel, "use cache: remote" enables the Vercel Data Cache which stores
 * the cached response in a distributed cache rather than just in the build output.
 *
 * Detects:
 * - fetch() calls to external domains
 * - Third-party API clients (identified by common patterns)
 */
export class ExternalApiNeedsRemoteCacheRule implements Rule {
  name = 'external-api-needs-remote-cache'

  // Common external API client patterns
  private externalApiPatterns = [
    'client.',       // Generic client pattern
    'api.',          // API clients
    '.stores.',      // Mixedbread pattern
    'shopifyFetch',  // Shopify API
    'stripe.',       // Stripe
    'sanity.',       // Sanity CMS
    'contentful.',   // Contentful
    'prismic.',      // Prismic
  ]

  check(
    node: any,
    context: VisitorContext,
    cacheKind: CacheKind
  ): Issue | null {
    // Only flag if using default cache (not remote or private)
    if (cacheKind !== 'default') {
      return null
    }

    // We need to check the parent function node, not the cache directive node
    // The cache directive node is just the "use cache" expression statement
    // We need to traverse up to find the enclosing function and check its body
    return null // Will be checked in a separate pass
  }

  /**
   * Check function for external API calls
   * Called during function traversal with the actual function node
   */
  checkFunctionForExternalAPI(
    functionNode: any,
    cacheDirectiveNode: any,
    context: VisitorContext,
    cacheKind: CacheKind
  ): Issue | null {
    // Only flag if using default cache (not remote or private)
    if (cacheKind !== 'default') {
      return null
    }

    // Check if the function makes external API calls
    const hasExternalAPICall = this.findExternalAPICall(functionNode)

    if (!hasExternalAPICall) {
      return null
    }

    return {
      rule: this.name,
      severity: 'warning',
      message: 'External API call detected with "use cache" instead of "use cache: remote"',
      suggestion: [
        'Change to "use cache: remote" to use Vercel Data Cache',
        'This enables distributed caching for external API responses',
        'Benefits: faster response times, reduced API costs, better scalability',
      ].join('\n'),
      location: {
        file: context.filename,
        line: cacheDirectiveNode.loc?.start?.line || 0,
        column: cacheDirectiveNode.loc?.start?.column || 0,
      },
      autoFixable: true,
      fix: () => '"use cache: remote"',
    }
  }

  /**
   * Check if function makes external API calls
   */
  private findExternalAPICall(functionNode: any): boolean {
    if (!functionNode || !functionNode.body) return false

    const checkNode = (node: any, depth = 0): boolean => {
      if (!node || typeof node !== 'object' || depth > 30) return false

      // Check for fetch() calls
      if (node.type === 'CallExpression') {
        const calleeName = this.getCalleeName(node)

        if (calleeName === 'fetch') {
          // Check if fetch URL is external (not relative path)
          const firstArg = node.arguments?.[0]
          if (firstArg?.type === 'Literal' && typeof firstArg.value === 'string') {
            const url = firstArg.value
            // External if starts with http:// or https://
            if (url.startsWith('http://') || url.startsWith('https://')) {
              return true
            }
          }
          // Also flag if URL is a variable (can't determine statically)
          if (firstArg?.type === 'Identifier' || firstArg?.type === 'MemberExpression') {
            return true
          }
        }

        // Check for external API client patterns in the callee chain
        const calleeChain = this.getCalleeChain(node)
        for (const pattern of this.externalApiPatterns) {
          if (calleeChain.includes(pattern)) {
            return true
          }
        }
      }

      // Recursively check children
      for (const key of Object.keys(node)) {
        const value = node[key]
        if (Array.isArray(value)) {
          for (const item of value) {
            if (checkNode(item, depth + 1)) return true
          }
        } else if (value && typeof value === 'object') {
          if (checkNode(value, depth + 1)) return true
        }
      }

      return false
    }

    // Start checking from the function body
    return checkNode(functionNode.body)
  }

  /**
   * Get the callee name from a call expression
   */
  private getCalleeName(node: any): string | null {
    if (!node.callee) return null

    if (node.callee.type === 'Identifier') {
      return node.callee.name
    }

    if (node.callee.type === 'MemberExpression' && node.callee.property) {
      return node.callee.property.name || null
    }

    return null
  }

  /**
   * Get the full callee chain for pattern matching
   * e.g., "client.stores.search" returns "client.stores.search"
   */
  private getCalleeChain(node: any): string {
    const buildChain = (n: any): string => {
      if (!n) return ''

      if (n.type === 'Identifier') {
        return n.name || ''
      }

      if (n.type === 'MemberExpression') {
        const object = buildChain(n.object)
        const property = n.property?.name || n.property?.value || ''
        return object ? `${object}.${property}` : property
      }

      if (n.type === 'CallExpression') {
        return buildChain(n.callee)
      }

      return ''
    }

    return buildChain(node.callee)
  }
}
