import type { CacheKind } from '../types'

/**
 * Check if a node is a "use cache" directive
 */
export function isUseCacheDirective(node: any): boolean {
  return (
    node.type === 'ExpressionStatement' &&
    node.expression?.type === 'Literal' &&
    typeof node.expression.value === 'string' &&
    node.expression.value.startsWith('use cache')
  )
}

/**
 * Extract cache kind from directive
 * "use cache" -> "default"
 * "use cache: private" -> "private"
 * "use cache: remote" -> "remote"
 * "use cache: custom" -> "custom"
 */
export function extractCacheKind(node: any): CacheKind {
  if (!isUseCacheDirective(node)) {
    return 'default'
  }

  const value = node.expression.value

  if (value === 'use cache') return 'default'

  // Match "use cache: <kind>"
  const match = value.match(/^use cache:\s*(\w+)$/)
  return match ? match[1] : 'default'
}

/**
 * Check if function call is a dynamic API (cookies, headers, connection)
 */
export function isDynamicAPI(node: any): boolean {
  if (node.type !== 'CallExpression') return false

  const calleeName = getCalleeName(node)
  return ['cookies', 'headers', 'connection'].includes(calleeName || '')
}

/**
 * Get the name of the called function
 */
export function getCalleeName(node: any): string | null {
  if (!node.callee) return null

  // Direct call: foo()
  if (node.callee.type === 'Identifier') {
    return node.callee.name
  }

  // Member call: obj.foo()
  if (node.callee.type === 'MemberExpression' && node.callee.property) {
    return node.callee.property.name || null
  }

  return null
}

/**
 * Check if node is inside an async function
 */
export function isInsideAsyncFunction(node: any, ancestors: any[]): boolean {
  for (let i = ancestors.length - 1; i >= 0; i--) {
    const ancestor = ancestors[i]
    if (
      (ancestor.type === 'FunctionDeclaration' ||
        ancestor.type === 'FunctionExpression' ||
        ancestor.type === 'ArrowFunctionExpression') &&
      ancestor.async
    ) {
      return true
    }
  }
  return false
}

/**
 * Check if there's a Suspense boundary in ancestors
 */
export function hasParentSuspense(ancestors: any[]): boolean {
  for (const ancestor of ancestors) {
    if (
      ancestor.type === 'JSXElement' &&
      ancestor.openingElement?.name?.name === 'Suspense'
    ) {
      return true
    }
  }
  return false
}

/**
 * Get function name from node
 */
export function getFunctionName(node: any): string | null {
  if (node.type === 'FunctionDeclaration' && node.id) {
    return node.id.name
  }

  if (node.type === 'VariableDeclarator' && node.id) {
    return node.id.name
  }

  return null
}

/**
 * Simple traversal function for AST nodes
 */
export function traverse(
  node: any,
  visitor: Record<string, (node: any, ancestors: any[]) => void>,
  ancestors: any[] = []
) {
  if (!node || typeof node !== 'object') return

  // Call visitor for this node type
  const visitorFn = visitor[node.type]
  if (visitorFn) {
    visitorFn(node, ancestors)
  }

  // Traverse children
  const newAncestors = [...ancestors, node]

  for (const key of Object.keys(node)) {
    const value = node[key]

    if (Array.isArray(value)) {
      for (const item of value) {
        if (item && typeof item === 'object') {
          traverse(item, visitor, newAncestors)
        }
      }
    } else if (value && typeof value === 'object') {
      traverse(value, visitor, newAncestors)
    }
  }
}
