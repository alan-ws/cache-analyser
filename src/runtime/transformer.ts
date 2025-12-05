/**
 * AST transformer that instruments "use cache" functions with debugging code
 * This transforms source code at build/dev time to inject our wrapper
 */

import { parseSync } from 'oxc-parser'

/**
 * Transform source code to instrument "use cache" functions
 * Returns transformed code with debugging wrappers injected
 */
export function transformCacheDirectives(
  code: string,
  filename: string
): { code: string; modified: boolean } {
  // Quick check: skip files without cache directives
  if (!code.includes('use cache')) {
    return { code, modified: false }
  }

  try {
    // oxc-parser API: parseSync(filename, sourceCode)
    const result = parseSync(filename, code)

    if (!result.program) {
      return { code, modified: false }
    }

    // Find all functions with "use cache" directives
    const modifications: Array<{
      start: number
      end: number
      replacement: string
    }> = []

    visitProgram(result.program, (node: any, cacheDirective: string | null) => {
      if (!cacheDirective) return

      // Extract cache kind (default, private, remote, etc.)
      const cacheKind = extractCacheKind(cacheDirective)

      // Get function info
      const fnInfo = extractFunctionInfo(node, filename)

      // Get the function body (everything after "use cache" directive)
      const bodyStart = node.body.start
      const bodyEnd = node.body.end
      const firstStatement = node.body.body[0]

      // Start after the "use cache" directive
      const contentStart = firstStatement.end
      const originalBody = code.slice(contentStart, bodyEnd - 1).trim() // -1 to exclude closing brace

      // Generate wrapped version
      const wrappedBody = generateWrappedBody(fnInfo, cacheKind, originalBody)

      modifications.push({
        start: bodyStart + 1, // After opening brace
        end: bodyEnd - 1, // Before closing brace
        replacement: wrappedBody,
      })
    })

    if (modifications.length === 0) {
      return { code, modified: false }
    }

    // Apply modifications (in reverse order to maintain offsets)
    let transformedCode = code
    const sortedMods = modifications.sort((a, b) => b.start - a.start)

    for (const mod of sortedMods) {
      transformedCode =
        transformedCode.slice(0, mod.start) +
        mod.replacement +
        transformedCode.slice(mod.end)
    }

    // Add imports at the top
    const importStatement = `import { withCacheDebug } from '@lliam.nan/cache-analyser/runtime';\n`
    transformedCode = importStatement + transformedCode

    return { code: transformedCode, modified: true }
  } catch (error) {
    console.error(`[Cache Debug] Failed to transform ${filename}:`, error)
    return { code, modified: false }
  }
}

/**
 * Visit AST nodes and find functions with "use cache"
 */
function visitProgram(
  program: any,
  callback: (node: any, cacheDirective: string | null) => void
): void {
  function visit(node: any): void {
    if (!node || typeof node !== 'object') return

    // Handle ExportNamedDeclaration that wraps function declarations
    if (node.type === 'ExportNamedDeclaration' && node.declaration) {
      visit(node.declaration)
      return // Don't continue recursing - we already visited the declaration
    }

    // Check if this is a function with "use cache"
    if (isFunctionNode(node)) {
      const directive = findCacheDirective(node)
      if (directive) {
        callback(node, directive)
        return // Don't recurse into function body - we're transforming it
      }
    }

    // Recursively visit children
    for (const key in node) {
      const child = node[key]
      if (Array.isArray(child)) {
        child.forEach(visit)
      } else if (child && typeof child === 'object') {
        visit(child)
      }
    }
  }

  visit(program)
}

/**
 * Check if node is a function (declaration, expression, or arrow)
 */
function isFunctionNode(node: any): boolean {
  return (
    node.type === 'FunctionDeclaration' ||
    node.type === 'FunctionExpression' ||
    node.type === 'ArrowFunctionExpression'
  )
}

/**
 * Find "use cache" directive in function body
 */
function findCacheDirective(node: any): string | null {
  if (!node.body || !node.body.body || !Array.isArray(node.body.body)) {
    return null
  }

  const firstStatement = node.body.body[0]
  if (
    firstStatement?.type === 'ExpressionStatement' &&
    (firstStatement.expression?.type === 'StringLiteral' ||
     firstStatement.expression?.type === 'Literal')
  ) {
    const value = firstStatement.expression.value
    if (value && typeof value === 'string' && value.startsWith('use cache')) {
      return value
    }
  }

  return null
}

/**
 * Extract cache kind from directive (e.g., "use cache: private" -> "private")
 */
function extractCacheKind(directive: string): string {
  const match = directive.match(/use cache(?::\s*(.+))?/)
  return match?.[1]?.trim() || 'default'
}

/**
 * Extract function information for debugging
 */
function extractFunctionInfo(node: any, filename: string): {
  name: string
  location: string
  isAsync: boolean
} {
  const name =
    node.id?.name ||
    node.key?.name ||
    (node.type === 'ArrowFunctionExpression' ? 'anonymous' : 'unknown')

  const line = node.loc?.start?.line || 0

  return {
    name,
    location: `${filename}:${line}`,
    isAsync: node.async === true,
  }
}

/**
 * Generate fully wrapped function body with instrumentation
 */
function generateWrappedBody(
  fnInfo: { name: string; location: string; isAsync: boolean },
  cacheKind: string,
  originalBody: string
): string {
  // Escape single quotes in strings to prevent breaking the generated code
  const escapedName = fnInfo.name.replace(/'/g, "\\'")
  const escapedLocation = fnInfo.location.replace(/'/g, "\\'")
  const escapedKind = cacheKind.replace(/'/g, "\\'")

  // Note: We don't capture arguments since "use cache" functions can't access them
  // Users should use the CLI analyzer for static analysis instead
  return `
  'use cache';
  return await withCacheDebug(
    {
      fnName: '${escapedName}',
      cacheKind: '${escapedKind}',
      location: '${escapedLocation}',
      cacheKey: '', // Will be generated by withCacheDebug
      startTime: Date.now(),
      args: [] // Cannot capture args in "use cache" functions
    },
    async () => {
      ${originalBody}
    }
  );
  `
}
