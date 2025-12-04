import type { Rule, Issue, VisitorContext, CacheKind } from '../../types'

/**
 * Rule: "use cache: private" must be wrapped in Suspense boundary
 *
 * Private caches are always dynamic and need a Suspense boundary
 * to handle the async loading state.
 */
export class PrivateCacheWithoutSuspenseRule implements Rule {
  name = 'private-cache-without-suspense'

  check(
    node: any,
    context: VisitorContext,
    cacheKind: CacheKind
  ): Issue | null {
    // Only check "use cache: private"
    if (cacheKind !== 'private') {
      return null
    }

    // Check if there's a parent Suspense boundary
    if (context.hasParentSuspense) {
      return null
    }

    return {
      rule: this.name,
      severity: 'error',
      message: '"use cache: private" must be wrapped in a <Suspense> boundary',
      suggestion:
        'Wrap the component using this cache in <Suspense fallback={<Loading />}>',
      location: {
        file: context.filename,
        line: node.loc?.start?.line || 0,
        column: node.loc?.start?.column || 0,
      },
      autoFixable: false, // Can't auto-fix JSX structure
    }
  }
}
