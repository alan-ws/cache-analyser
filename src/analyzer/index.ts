import { readFileSync } from 'fs'
import { Parser } from './parser'
import { ASTVisitor } from './visitor'
import { getAllRules } from './rules'
import type { AnalysisResult, Rule } from '../types'

export class CacheAnalyzer {
  private parser: Parser
  private rules: Rule[]

  constructor(customRules?: Rule[]) {
    this.parser = new Parser()
    this.rules = customRules || getAllRules()
  }

  /**
   * Analyze a single file
   */
  analyzeFile(filePath: string): AnalysisResult {
    const code = readFileSync(filePath, 'utf-8')

    // Quick check: skip files without cache directives AND without dynamic APIs
    // We need to parse files with cookies/headers/connection even without cache directives
    const hasCacheDirective = Parser.hasCacheDirective(code)
    const hasDynamicAPI = this.hasDynamicAPI(code)
    const hasRevalidate = this.hasRevalidate(code)

    if (!hasCacheDirective && !hasDynamicAPI && !hasRevalidate) {
      return {
        file: filePath,
        issues: [],
        opportunities: [],
        stats: {
          totalFunctions: 0,
          cachedFunctions: 0,
          dynamicContexts: 0,
        },
      }
    }

    // Parse the file
    const parseResult = this.parser.parse(code, filePath)

    if (!parseResult.success || !parseResult.program) {
      // Return parse errors as issues
      return {
        file: filePath,
        issues: parseResult.errors.map((err) => ({
          rule: 'parse-error',
          severity: 'error' as const,
          message: `Parse error: ${err.message}`,
          suggestion: 'Fix syntax errors in file',
          location: {
            file: filePath,
            line: err.line,
            column: err.column,
          },
          autoFixable: false,
        })),
        opportunities: [],
        stats: {
          totalFunctions: 0,
          cachedFunctions: 0,
          dynamicContexts: 0,
        },
      }
    }

    // Visit AST and collect issues
    const getLineNumber = (parseResult.program as any).__getLineNumber || (() => 0)
    const visitor = new ASTVisitor(filePath, this.rules, getLineNumber)
    const issues = visitor.visit(parseResult.program)

    // Get stats from visitor
    const stats = visitor.getStats()

    // TODO: Detect opportunities (Phase 2)
    const opportunities: any[] = []

    return {
      file: filePath,
      issues,
      opportunities,
      stats,
    }
  }

  /**
   * Analyze multiple files
   */
  analyzeFiles(filePaths: string[]): AnalysisResult[] {
    return filePaths.map((filePath) => this.analyzeFile(filePath))
  }

  /**
   * Quick check if code contains dynamic API calls
   */
  private hasDynamicAPI(code: string): boolean {
    return (
      code.includes('cookies()') ||
      code.includes('headers()') ||
      code.includes('connection()') ||
      code.includes('draftMode()')
    )
  }

  /**
   * Quick check if code contains revalidate calls
   */
  private hasRevalidate(code: string): boolean {
    return (
      code.includes('revalidateTag') ||
      code.includes('revalidatePath')
    )
  }
}
