// Core types for the analyzer

export type CacheKind = 'default' | 'private' | 'remote' | string

export type Severity = 'error' | 'warning' | 'info'

export interface Location {
  file: string
  line: number
  column: number
}

export interface Issue {
  rule: string
  severity: Severity
  message: string
  suggestion: string
  location: Location
  autoFixable: boolean
  fix?: () => string
}

export interface Opportunity {
  id: string
  priority: 'high' | 'medium' | 'low'
  location: Location
  reason: string
  recommendation: string
  estimatedImpact: string
}

export interface AnalysisResult {
  file: string
  issues: Issue[]
  opportunities: Opportunity[]
  stats: {
    totalFunctions: number
    cachedFunctions: number
    dynamicContexts: number
  }
}

export interface VisitorContext {
  filename: string
  isInDynamicContext: boolean
  currentFunction: string | null
  imports: Map<string, string>
  hasParentSuspense: boolean
  getLineNumber?: (node: any) => number
}

export interface Rule {
  name: string
  check(
    node: any,
    context: VisitorContext,
    cacheKind: CacheKind
  ): Issue | null
}

export interface ParseResult {
  success: boolean
  program?: any
  errors: ParseError[]
}

export interface ParseError {
  message: string
  line: number
  column: number
}
