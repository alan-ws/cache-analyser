export { NoCacheInDynamicContextRule } from './no-cache-in-dynamic-context'
export { PrivateCacheWithoutSuspenseRule } from './private-cache-without-suspense'
export { ShortLivedCacheInPrerenderRule } from './short-lived-cache-in-prerender'
export { NoCookiesWithoutCacheStrategyRule } from './no-cookies-without-cache-strategy'
export { ExternalApiNeedsRemoteCacheRule } from './external-api-needs-remote-cache'
export { InvalidRevalidateTagArgsRule } from './invalid-revalidate-tag-args'
export { AsyncComponentNeedsSuspenseOrCacheRule } from './async-component-needs-suspense-or-cache'

import { NoCacheInDynamicContextRule } from './no-cache-in-dynamic-context'
import { PrivateCacheWithoutSuspenseRule } from './private-cache-without-suspense'
import { ShortLivedCacheInPrerenderRule } from './short-lived-cache-in-prerender'
import { NoCookiesWithoutCacheStrategyRule } from './no-cookies-without-cache-strategy'
import { ExternalApiNeedsRemoteCacheRule } from './external-api-needs-remote-cache'
import { InvalidRevalidateTagArgsRule } from './invalid-revalidate-tag-args'
import { AsyncComponentNeedsSuspenseOrCacheRule } from './async-component-needs-suspense-or-cache'
import type { Rule } from '../../types'

/**
 * Get all built-in rules
 */
export function getAllRules(): Rule[] {
  return [
    // Original Phase 1 rules
    new NoCacheInDynamicContextRule(),
    new PrivateCacheWithoutSuspenseRule(),
    new ShortLivedCacheInPrerenderRule(),

    // New rules from enterprise-commerce analysis
    new ExternalApiNeedsRemoteCacheRule(),
    new InvalidRevalidateTagArgsRule(),
    new NoCookiesWithoutCacheStrategyRule(),
    new AsyncComponentNeedsSuspenseOrCacheRule(),
  ]
}
