#!/usr/bin/env node

import { Command } from 'commander'
import { glob } from 'glob'
import ora from 'ora'
import { CacheAnalyzer } from '../analyzer'
import { Reporter } from './reporter'

const program = new Command()

program
  .name('next-cache-analyzer')
  .description('Static analyzer for Next.js cache directives')
  .version('0.1.0')

program
  .command('analyze [pattern]')
  .description('Analyze Next.js files for cache issues')
  .option('-o, --output <type>', 'Output format (console|json)', 'console')
  .option('--fix', 'Auto-fix issues where possible')
  .option('--strict', 'Exit with error code if issues found')
  .action(async (pattern: string = 'app/**/*.{ts,tsx,js,jsx}', options) => {
    const spinner = ora('Finding files...').start()

    try {
      // Find all matching files
      const files = await glob(pattern, {
        ignore: ['**/node_modules/**', '**/.next/**', '**/dist/**'],
        absolute: true,
      })

      if (files.length === 0) {
        spinner.fail('No files found')
        process.exit(1)
      }

      spinner.text = `Analyzing ${files.length} files...`

      // Analyze files
      const analyzer = new CacheAnalyzer()
      const results = analyzer.analyzeFiles(files)

      spinner.stop()

      // Report results
      const reporter = new Reporter()
      if (options.output === 'json') {
        reporter.printJSON(results)
      } else {
        reporter.printResults(results)
      }

      // Exit with error if issues found in strict mode
      if (options.strict) {
        const hasErrors = results.some((r) =>
          r.issues.some((i) => i.severity === 'error')
        )
        if (hasErrors) {
          process.exit(1)
        }
      }
    } catch (error: any) {
      spinner.fail(`Error: ${error.message}`)
      process.exit(1)
    }
  })

program.parse()
