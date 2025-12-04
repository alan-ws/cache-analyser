import type { Rule, Issue, VisitorContext, CacheKind } from '../../types'

/**
 * Rule: invalid-revalidate-tag-args
 *
 * Validates usage of revalidateTag() arguments
 *
 * Valid usage patterns:
 * ```typescript
 * revalidateTag(TAGS.cart);  // No profile - uses default
 * revalidateTag(TAGS.cart, "days");  // String profile name
 * revalidateTag(TAGS.cart, { expire: 3600 });  // Object with expire
 * ```
 *
 * Invalid usage:
 * ```typescript
 * revalidateTag();  // Missing tag
 * revalidateTag(TAGS.cart, 123);  // Invalid profile type (number)
 * revalidateTag(TAGS.cart, { invalid: true });  // Invalid object shape
 * ```
 *
 * Current Next.js API: revalidateTag(tag: string, profile?: string | { expire?: number }): void
 */
export class InvalidRevalidateTagArgsRule implements Rule {
  name = 'invalid-revalidate-tag-args'

  check(
    node: any,
    context: VisitorContext,
    cacheKind: CacheKind
  ): Issue | null {
    // This rule doesn't check cache directives, but revalidateTag calls
    // We'll implement this as a separate check in the visitor
    return null
  }

  /**
   * Check if revalidateTag() call has invalid arguments
   * Should be called during CallExpression traversal
   */
  checkRevalidateTagCall(node: any, context: VisitorContext): Issue | null {
    // Check if this is a call to revalidateTag
    if (
      node.type !== 'CallExpression' ||
      !this.isRevalidateTagCall(node)
    ) {
      return null
    }

    const argCount = node.arguments?.length || 0

    // revalidateTag(tag, profile?)
    // Requires 1 or 2 arguments
    if (argCount < 1) {
      return {
        rule: this.name,
        severity: 'error',
        message: 'revalidateTag() requires at least 1 argument (tag)',
        suggestion: [
          'API: revalidateTag(tag: string, profile?: string | { expire?: number }): void',
          'Example: revalidateTag("products")',
          'Example: revalidateTag("products", "days")',
          'Example: revalidateTag("products", { expire: 3600 })',
        ].join('\n'),
        location: {
          file: context.filename,
          line: node.loc?.start?.line || 0,
          column: node.loc?.start?.column || 0,
        },
        autoFixable: false,
      }
    }

    if (argCount > 2) {
      return {
        rule: this.name,
        severity: 'error',
        message: `revalidateTag() called with ${argCount} arguments, but expects 1-2`,
        suggestion: [
          'API: revalidateTag(tag: string, profile?: string | { expire?: number }): void',
          'Remove extra arguments',
        ].join('\n'),
        location: {
          file: context.filename,
          line: node.loc?.start?.line || 0,
          column: node.loc?.start?.column || 0,
        },
        autoFixable: false,
      }
    }

    // Validate second argument type if present
    if (argCount === 2) {
      const secondArg = node.arguments[1]

      // Should be string literal or object expression
      if (secondArg.type === 'Literal') {
        // String profile name - this is valid
        if (typeof secondArg.value !== 'string') {
          return {
            rule: this.name,
            severity: 'error',
            message: `revalidateTag() profile must be a string or object, got ${typeof secondArg.value}`,
            suggestion: [
              'Use a string profile name: "days", "hours", "weeks", "max"',
              'Or use an object: { expire: 3600 }',
            ].join('\n'),
            location: {
              file: context.filename,
              line: node.loc?.start?.line || 0,
              column: node.loc?.start?.column || 0,
            },
            autoFixable: false,
          }
        }
      } else if (secondArg.type === 'ObjectExpression') {
        // Object with expire property - validate shape
        const hasExpire = secondArg.properties?.some((prop: any) =>
          prop.key?.name === 'expire' || prop.key?.value === 'expire'
        )

        if (!hasExpire) {
          return {
            rule: this.name,
            severity: 'warning',
            message: 'revalidateTag() profile object should have an "expire" property',
            suggestion: [
              'Expected shape: { expire?: number }',
              'Example: revalidateTag("products", { expire: 3600 })',
            ].join('\n'),
            location: {
              file: context.filename,
              line: node.loc?.start?.line || 0,
              column: node.loc?.start?.column || 0,
            },
            autoFixable: false,
          }
        }
      } else if (secondArg.type !== 'Identifier') {
        // If it's an Identifier, we can't validate statically
        // Only flag if it's definitely wrong (not string, object, or identifier)
        return {
          rule: this.name,
          severity: 'warning',
          message: 'revalidateTag() profile should be a string or object',
          suggestion: [
            'API: revalidateTag(tag: string, profile?: string | { expire?: number }): void',
            'Use a string: "days", "hours", "weeks", "max"',
            'Or an object: { expire: 3600 }',
          ].join('\n'),
          location: {
            file: context.filename,
            line: node.loc?.start?.line || 0,
            column: node.loc?.start?.column || 0,
          },
          autoFixable: false,
        }
      }
    }

    return null
  }

  /**
   * Check if a call expression is revalidateTag
   */
  private isRevalidateTagCall(node: any): boolean {
    const callee = node.callee

    // Direct call: revalidateTag(...)
    if (callee?.type === 'Identifier' && callee.name === 'revalidateTag') {
      return true
    }

    // Import call: revalidate.tag(...) or cache.revalidateTag(...)
    if (
      callee?.type === 'MemberExpression' &&
      callee.property?.name === 'revalidateTag'
    ) {
      return true
    }

    return false
  }

  /**
   * Check if revalidatePath() call has invalid arguments
   */
  checkRevalidatePathCall(node: any, context: VisitorContext): Issue | null {
    // Check if this is a call to revalidatePath
    if (
      node.type !== 'CallExpression' ||
      !this.isRevalidatePathCall(node)
    ) {
      return null
    }

    const argCount = node.arguments?.length || 0

    // revalidatePath can have 1 or 2 arguments (path, type?)
    // type is optional and can be 'page' or 'layout'
    if (argCount < 1 || argCount > 2) {
      return {
        rule: this.name,
        severity: 'error',
        message: `revalidatePath() called with ${argCount} argument(s), but expects 1-2`,
        suggestion: [
          'Standard API: revalidatePath(path: string, type?: "page" | "layout"): void',
          'Example: revalidatePath("/products")',
          'Example: revalidatePath("/", "layout")',
        ].join('\n'),
        location: {
          file: context.filename,
          line: node.loc?.start?.line || 0,
          column: node.loc?.start?.column || 0,
        },
        autoFixable: false,
      }
    }

    // Check if second argument is valid (if present)
    if (argCount === 2) {
      const secondArg = node.arguments[1]
      if (secondArg?.type === 'Literal') {
        const value = secondArg.value
        if (value !== 'page' && value !== 'layout') {
          return {
            rule: this.name,
            severity: 'error',
            message: `revalidatePath() second argument must be "page" or "layout", got "${value}"`,
            suggestion: 'Use "page" for single pages or "layout" for layout routes',
            location: {
              file: context.filename,
              line: node.loc?.start?.line || 0,
              column: node.loc?.start?.column || 0,
            },
            autoFixable: false,
          }
        }
      }
    }

    return null
  }

  /**
   * Check if a call expression is revalidatePath
   */
  private isRevalidatePathCall(node: any): boolean {
    const callee = node.callee

    // Direct call: revalidatePath(...)
    if (callee?.type === 'Identifier' && callee.name === 'revalidatePath') {
      return true
    }

    // Import call: revalidate.path(...) or cache.revalidatePath(...)
    if (
      callee?.type === 'MemberExpression' &&
      callee.property?.name === 'revalidatePath'
    ) {
      return true
    }

    return false
  }
}
