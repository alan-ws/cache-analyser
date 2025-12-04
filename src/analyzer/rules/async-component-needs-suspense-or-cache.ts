import type { Rule, Issue, VisitorContext, CacheKind } from '../../types'

/**
 * Rule: async-component-needs-suspense-or-cache
 *
 * Detects async Server Components that lack proper boundaries
 *
 * Anti-pattern from enterprise-commerce:
 * ```typescript
 * // WARN: Async server component without "use cache" or <Suspense>
 * export async function CategoryResults({...}) {
 *   const result = await getShopifyCategoryProductsData({...});
 *   return <div>{...}</div>; // Will be blocking at route level
 * }
 * ```
 *
 * Solutions:
 * 1. Add "use cache" directive to prerender
 * 2. Wrap in <Suspense> boundary at call site
 * 3. Use connection() to mark as intentionally dynamic
 */
export class AsyncComponentNeedsSuspenseOrCacheRule implements Rule {
  name = 'async-component-needs-suspense-or-cache'

  check(
    node: any,
    context: VisitorContext,
    cacheKind: CacheKind
  ): Issue | null {
    // This rule checks at function level, not cache directive level
    return null
  }

  /**
   * Check if an async function component lacks proper boundary
   */
  checkAsyncComponent(
    functionNode: any,
    context: VisitorContext,
    hasCacheDirective: boolean
  ): Issue | null {
    // Only check async functions
    if (!functionNode.async) {
      return null
    }

    // If has cache directive, it's fine
    if (hasCacheDirective) {
      return null
    }

    // Check if this looks like a React component (starts with capital letter)
    const functionName = this.getFunctionName(functionNode)
    if (!functionName || !this.isComponentName(functionName)) {
      return null
    }

    // Check if function returns JSX
    if (!this.returnsJSX(functionNode)) {
      return null
    }

    // Check if it has connection() call (intentionally dynamic)
    if (this.hasConnectionCall(functionNode)) {
      return null
    }

    // Found async component without cache or boundary
    return {
      rule: this.name,
      severity: 'warning',
      message: `Async Server Component "${functionName}" lacks cache directive or Suspense boundary`,
      suggestion: [
        'Option 1: Add "use cache" + cacheLife() + cacheTag() to prerender',
        'Option 2: Wrap calls to this component in <Suspense fallback={...}>',
        'Option 3: Add connection() to mark as intentionally dynamic',
        '',
        'Without these, this component will block the entire route until resolved',
      ].join('\n'),
      location: {
        file: context.filename,
        line: functionNode.loc?.start?.line || 0,
        column: functionNode.loc?.start?.column || 0,
      },
      autoFixable: false,
    }
  }

  /**
   * Get function name from various node types
   */
  private getFunctionName(node: any): string | null {
    // FunctionDeclaration
    if (node.type === 'FunctionDeclaration' && node.id) {
      return node.id.name
    }

    // VariableDeclarator: const MyComponent = async function() {}
    if (node.type === 'VariableDeclarator' && node.id) {
      return node.id.name
    }

    // ArrowFunctionExpression assigned to variable
    // This would be in parent context

    return null
  }

  /**
   * Check if name follows React component naming (PascalCase)
   */
  private isComponentName(name: string): boolean {
    // React components start with capital letter
    return /^[A-Z]/.test(name)
  }

  /**
   * Check if function returns JSX
   */
  private returnsJSX(functionNode: any): boolean {
    const checkNode = (node: any, depth = 0): boolean => {
      if (!node || typeof node !== 'object' || depth > 15) return false

      // JSX Element
      if (node.type === 'JSXElement' || node.type === 'JSXFragment') {
        return true
      }

      // Return statement with JSX
      if (node.type === 'ReturnStatement') {
        return checkNode(node.argument, depth + 1)
      }

      // Recursively check body
      if (node.body) {
        if (Array.isArray(node.body)) {
          for (const item of node.body) {
            if (checkNode(item, depth + 1)) return true
          }
        } else {
          return checkNode(node.body, depth + 1)
        }
      }

      // Check object properties
      for (const key of Object.keys(node)) {
        if (key === 'loc' || key === 'range') continue
        const value = node[key]
        if (Array.isArray(value)) {
          for (const item of value) {
            if (checkNode(item, depth + 1)) return true
          }
        }
      }

      return false
    }

    return checkNode(functionNode.body)
  }

  /**
   * Check if function calls connection()
   */
  private hasConnectionCall(functionNode: any): boolean {
    const checkNode = (node: any, depth = 0): boolean => {
      if (!node || typeof node !== 'object' || depth > 15) return false

      // Check for connection() call
      if (
        node.type === 'CallExpression' &&
        node.callee?.type === 'Identifier' &&
        node.callee.name === 'connection'
      ) {
        return true
      }

      // Recursively check children
      for (const key of Object.keys(node)) {
        if (key === 'loc' || key === 'range') continue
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

    return checkNode(functionNode.body)
  }
}
