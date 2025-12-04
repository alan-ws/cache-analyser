import { parseSync } from 'oxc-parser'
import type { ParseResult } from '../types'

export class Parser {
  private sourceCode: string = ''
  private lineStarts: number[] = []

  /**
   * Parse a source file using oxc (fast Rust-based parser)
   */
  parse(code: string, filename: string): ParseResult {
    try {
      // Store source for line number calculation
      this.sourceCode = code
      this.calculateLineStarts()

      // oxc-parser API: parseSync(filename: string, sourceText: string, options?)
      const result = parseSync(filename, code)

      if (result.errors && result.errors.length > 0) {
        return {
          success: false,
          errors: result.errors.map((err: any) => ({
            message: err.message || 'Parse error',
            line: err.line || 0,
            column: err.column || 0,
          })),
        }
      }

      // Inject line number calculator into program
      ;(result.program as any).__getLineNumber = this.getLineNumber.bind(this)

      return {
        success: true,
        program: result.program,
        errors: [],
      }
    } catch (error: any) {
      return {
        success: false,
        errors: [
          {
            message: error.message || 'Unknown parse error',
            line: 0,
            column: 0,
          },
        ],
      }
    }
  }

  /**
   * Calculate line start positions for line number lookup
   */
  private calculateLineStarts(): void {
    this.lineStarts = [0] // Line 1 starts at byte 0
    for (let i = 0; i < this.sourceCode.length; i++) {
      if (this.sourceCode[i] === '\n') {
        this.lineStarts.push(i + 1)
      }
    }
  }

  /**
   * Convert byte offset to line number
   */
  getLineNumber(byteOffset: number): number {
    if (byteOffset < 0) return 1

    // Binary search for the line
    let low = 0
    let high = this.lineStarts.length - 1

    while (low <= high) {
      const mid = Math.floor((low + high) / 2)
      const lineStart = this.lineStarts[mid]
      const nextLineStart = this.lineStarts[mid + 1] ?? Infinity

      if (byteOffset >= lineStart && byteOffset < nextLineStart) {
        return mid + 1 // Lines are 1-indexed
      }

      if (byteOffset < lineStart) {
        high = mid - 1
      } else {
        low = mid + 1
      }
    }

    return this.lineStarts.length
  }

  /**
   * Detect if file is module or script based on extension
   */
  private detectSourceType(filename: string): 'module' | 'script' {
    // Next.js files are always ES modules
    const ext = filename.split('.').pop()
    return ['ts', 'tsx', 'js', 'jsx', 'mjs', 'mts'].includes(ext || '')
      ? 'module'
      : 'script'
  }

  /**
   * Quick check if file contains cache directives without full parse
   */
  static hasCacheDirective(code: string): boolean {
    return code.includes('use cache')
  }
}
