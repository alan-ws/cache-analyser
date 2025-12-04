import type { Issue, Rule, VisitorContext } from '../types'
import {
  traverse,
  isUseCacheDirective,
  extractCacheKind,
  isDynamicAPI,
  hasParentSuspense,
  getFunctionName,
} from '../utils/ast-utils'

export class ASTVisitor {
  private context: VisitorContext
  private rules: Rule[]
  private stats = {
    totalFunctions: 0,
    cachedFunctions: 0,
    dynamicContexts: 0,
  }
  private functionCacheMap = new Map<any, boolean>() // Track which functions have cache directives
  private functionCacheKindMap = new Map<any, { kind: string; node: any }>() // Track cache kind and directive node
  private currentFunctionNode: any = null // Track current function being visited
  private getLineNumber: (offset: number) => number

  constructor(filename: string, rules: Rule[], getLineNumber?: (offset: number) => number) {
    this.rules = rules
    this.getLineNumber = getLineNumber || (() => 0)
    this.context = {
      filename,
      isInDynamicContext: false,
      currentFunction: null,
      imports: new Map(),
      hasParentSuspense: false,
      getLineNumber: (node: any) => {
        const offset = node?.start ?? node?.id?.start ?? 0
        return this.getLineNumber(offset)
      },
    }
  }

  /**
   * Visit AST and collect issues
   */
  visit(program: any): Issue[] {
    const issues: Issue[] = []

    // First pass: find all cache directives and mark functions
    this.markCachedFunctions(program)

    // Second pass: traverse and check all rules
    traverse(program, {
      // Detect "use cache" directives
      ExpressionStatement: (node, ancestors) => {
        if (isUseCacheDirective(node)) {
          const cacheKind = extractCacheKind(node)
          this.stats.cachedFunctions++

          // Update context for Suspense check
          this.context.hasParentSuspense = hasParentSuspense(ancestors)

          // Run all cache-directive rules
          for (const rule of this.rules) {
            const issue = rule.check(node, this.context, cacheKind)
            if (issue) {
              issues.push(issue)
            }
          }
        }
      },

      // Track dynamic API calls and check revalidateTag/revalidatePath
      CallExpression: (node) => {
        // Track dynamic APIs
        if (isDynamicAPI(node)) {
          this.context.isInDynamicContext = true
          this.stats.dynamicContexts++
        }

        // Check revalidateTag and revalidatePath calls
        for (const rule of this.rules) {
          // Check revalidateTag
          if ('checkRevalidateTagCall' in rule && typeof rule.checkRevalidateTagCall === 'function') {
            const issue = (rule as any).checkRevalidateTagCall(node, this.context)
            if (issue) issues.push(issue)
          }

          // Check revalidatePath
          if ('checkRevalidatePathCall' in rule && typeof rule.checkRevalidatePathCall === 'function') {
            const issue = (rule as any).checkRevalidatePathCall(node, this.context)
            if (issue) issues.push(issue)
          }
        }
      },

      // Track function boundaries and check async components
      FunctionDeclaration: (node, ancestors) => {
        this.stats.totalFunctions++
        const prevFunction = this.context.currentFunction
        const prevFunctionNode = this.currentFunctionNode

        this.context.currentFunction = getFunctionName(node)
        this.currentFunctionNode = node

        // Check if this function needs cache strategy (cookies without cache)
        const hasCacheDirective = this.functionCacheMap.get(node) || false
        const cacheInfo = this.functionCacheKindMap.get(node)

        for (const rule of this.rules) {
          // Check functions using cookies/headers without cache
          if ('checkFunction' in rule && typeof rule.checkFunction === 'function') {
            const issue = (rule as any).checkFunction(node, this.context, hasCacheDirective)
            if (issue) issues.push(issue)
          }

          // Check async components without suspense/cache
          if ('checkAsyncComponent' in rule && typeof rule.checkAsyncComponent === 'function') {
            const issue = (rule as any).checkAsyncComponent(node, this.context, hasCacheDirective)
            if (issue) issues.push(issue)
          }

          // Check for external API calls with wrong cache type
          if (cacheInfo && 'checkFunctionForExternalAPI' in rule && typeof rule.checkFunctionForExternalAPI === 'function') {
            const issue = (rule as any).checkFunctionForExternalAPI(
              node,
              cacheInfo.node,
              this.context,
              cacheInfo.kind
            )
            if (issue) issues.push(issue)
          }
        }

        // After visiting function, reset context
        return () => {
          this.context.currentFunction = prevFunction
          this.context.isInDynamicContext = false
          this.currentFunctionNode = prevFunctionNode
        }
      },

      // Also track arrow functions and function expressions
      ArrowFunctionExpression: (node) => {
        this.stats.totalFunctions++

        // Check for async component pattern
        const hasCacheDirective = this.functionCacheMap.get(node) || false
        for (const rule of this.rules) {
          if ('checkAsyncComponent' in rule && typeof rule.checkAsyncComponent === 'function') {
            const issue = (rule as any).checkAsyncComponent(node, this.context, hasCacheDirective)
            if (issue) issues.push(issue)
          }
        }
      },

      FunctionExpression: (node) => {
        this.stats.totalFunctions++

        // Check for async component pattern
        const hasCacheDirective = this.functionCacheMap.get(node) || false
        for (const rule of this.rules) {
          if ('checkAsyncComponent' in rule && typeof rule.checkAsyncComponent === 'function') {
            const issue = (rule as any).checkAsyncComponent(node, this.context, hasCacheDirective)
            if (issue) issues.push(issue)
          }
        }
      },

      // Track imports (cookies, headers, etc.)
      ImportDeclaration: (node) => {
        if (node.source?.value) {
          const source = node.source.value

          // Track next/headers imports
          if (source === 'next/headers' || source === 'next/server' || source === 'next/cache') {
            for (const specifier of node.specifiers || []) {
              if (specifier.local?.name) {
                this.context.imports.set(specifier.local.name, source)
              }
            }
          }
        }
      },
    })

    return issues
  }

  /**
   * First pass: mark all functions that have cache directives
   */
  private markCachedFunctions(program: any) {
    const markNode = (node: any, parentFunction: any = null) => {
      if (!node || typeof node !== 'object') return

      // Track current function scope
      let currentFunction = parentFunction
      if (
        node.type === 'FunctionDeclaration' ||
        node.type === 'FunctionExpression' ||
        node.type === 'ArrowFunctionExpression'
      ) {
        currentFunction = node
      }

      // Check if this is a cache directive
      if (
        node.type === 'ExpressionStatement' &&
        isUseCacheDirective(node) &&
        currentFunction
      ) {
        this.functionCacheMap.set(currentFunction, true)
        const cacheKind = extractCacheKind(node)
        this.functionCacheKindMap.set(currentFunction, {
          kind: cacheKind,
          node: node,
        })
      }

      // Recursively check children
      for (const key of Object.keys(node)) {
        const value = node[key]
        if (Array.isArray(value)) {
          for (const item of value) {
            if (item && typeof item === 'object') {
              markNode(item, currentFunction)
            }
          }
        } else if (value && typeof value === 'object') {
          markNode(value, currentFunction)
        }
      }
    }

    markNode(program)
  }

  /**
   * Get current context (for debugging)
   */
  getContext(): VisitorContext {
    return { ...this.context }
  }

  /**
   * Get collected stats
   */
  getStats() {
    return { ...this.stats }
  }
}
