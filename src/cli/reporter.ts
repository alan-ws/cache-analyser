import chalk from 'chalk'
import type { AnalysisResult, Issue } from '../types'

export class Reporter {
  /**
   * Print analysis results to console
   */
  printResults(results: AnalysisResult[]): void {
    const allIssues = results.flatMap((r) => r.issues)
    const errorCount = allIssues.filter((i) => i.severity === 'error').length
    const warningCount = allIssues.filter((i) => i.severity === 'warning')
      .length

    console.log(chalk.blue.bold('\n🔍 Next.js Cache Analyzer\n'))

    // Summary
    console.log(chalk.bold('📊 Summary'))
    console.log(`  Files analyzed: ${results.length}`)
    console.log(
      `  ${chalk.red('❌')} ${errorCount} critical issue${errorCount !== 1 ? 's' : ''}`
    )
    console.log(
      `  ${chalk.yellow('⚠️ ')} ${warningCount} warning${warningCount !== 1 ? 's' : ''}\n`
    )

    if (allIssues.length === 0) {
      console.log(chalk.green('✅ No issues found!\n'))
      return
    }

    // Critical Issues
    const errors = allIssues.filter((i) => i.severity === 'error')
    if (errors.length > 0) {
      console.log(chalk.red.bold('🚨 Critical Issues\n'))
      errors.forEach((issue, idx) => {
        this.printIssue(issue, idx + 1)
      })
    }

    // Warnings
    const warnings = allIssues.filter((i) => i.severity === 'warning')
    if (warnings.length > 0) {
      console.log(chalk.yellow.bold('⚠️  Warnings\n'))
      warnings.forEach((issue, idx) => {
        this.printIssue(issue, idx + 1)
      })
    }

    // Footer
    console.log(chalk.dim('\nRun with --help for more options'))
  }

  /**
   * Print a single issue
   */
  private printIssue(issue: Issue, index: number): void {
    const icon = issue.severity === 'error' ? '❌' : '⚠️ '
    const color = issue.severity === 'error' ? chalk.red : chalk.yellow

    // Create clickable file link for terminals (VS Code, iTerm2, etc.)
    // Format: file:///absolute/path/to/file.ts:line:column
    const fileLink = this.createClickableLink(
      issue.location.file,
      issue.location.line,
      issue.location.column
    )

    console.log(`  ${index}. ${fileLink}`)
    console.log(`     ${color(icon)} ${issue.message}`)
    console.log(`     ${chalk.blue('💡')} ${issue.suggestion}`)

    if (issue.autoFixable) {
      console.log(`     ${chalk.green('🔧 Auto-fixable')}`)
    }

    console.log()
  }

  /**
   * Create a clickable link for terminals
   * Supports VS Code, iTerm2, and other terminal emulators
   */
  private createClickableLink(
    file: string,
    line: number,
    column: number
  ): string {
    // Format: file:///path/to/file.ts:line:column
    // Most terminals recognize this format and make it clickable
    const location = `${file}:${line}:${column}`

    // Use ANSI escape codes for hyperlink (OSC 8)
    // Format: \x1b]8;;file:///path\x1b\\text\x1b]8;;\x1b\\
    const fileUrl = `file://${file}`

    // Create hyperlink using OSC 8 (supported by modern terminals)
    const hyperlink = `\x1b]8;;${fileUrl}\x1b\\${chalk.cyan.underline(location)}\x1b]8;;\x1b\\`

    return hyperlink
  }

  /**
   * Print JSON output
   */
  printJSON(results: AnalysisResult[]): void {
    console.log(JSON.stringify(results, null, 2))
  }
}
