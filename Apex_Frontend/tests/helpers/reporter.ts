import { fileURLToPath } from 'url'
import path from 'path'

export function isDirectExecution(metaUrl: string): boolean {
  if (!process.argv[1]) return false
  try {
    const filePath = fileURLToPath(metaUrl)
    return path.resolve(filePath).toLowerCase() === path.resolve(process.argv[1]).toLowerCase()
  } catch {
    return false
  }
}

export interface TestCaseResult {
  name: string
  status: 'PASS' | 'FAIL'
  durationMs: number
  error?: string
  details?: string
}

export class SuiteReporter {
  private suiteTitle: string
  private results: TestCaseResult[] = []
  private startTime: number = performance.now()

  constructor(suiteTitle: string) {
    this.suiteTitle = suiteTitle
    this.printHeader()
  }

  private printHeader() {
    const cyan = '\x1b[36m'
    const bold = '\x1b[1m'
    const reset = '\x1b[0m'
    console.log(`
${cyan}${bold}┌────────────────────────────────────────────────────────────────────────┐
│  TEST SUITE: ${this.suiteTitle.padEnd(58)}│
└────────────────────────────────────────────────────────────────────────┘${reset}`)
  }

  async runTest(name: string, fn: () => Promise<void> | void): Promise<boolean> {
    const green = '\x1b[32m'
    const red = '\x1b[31m'
    const bold = '\x1b[1m'
    const gray = '\x1b[90m'
    const reset = '\x1b[0m'

    const start = performance.now()
    try {
      await fn()
      const durationMs = Math.round(performance.now() - start)
      this.results.push({ name, status: 'PASS', durationMs })
      const dots = '.'.repeat(Math.max(2, 58 - name.length))
      console.log(`  ${green}${bold}✓ PASS${reset}  ${name} ${gray}${dots}${reset} (${durationMs}ms)`)
      return true
    } catch (err: any) {
      const durationMs = Math.round(performance.now() - start)
      const errorMsg = err?.message || String(err)
      this.results.push({ name, status: 'FAIL', durationMs, error: errorMsg })
      const dots = '.'.repeat(Math.max(2, 58 - name.length))
      console.log(`  ${red}${bold}✗ FAIL${reset}  ${name} ${gray}${dots}${reset} (${durationMs}ms)`)
      console.log(`        ${red}└─ Error: ${errorMsg}${reset}`)
      return false
    }
  }

  printSummary(): boolean {
    const total = this.results.length
    const passed = this.results.filter((r) => r.status === 'PASS').length
    const failed = this.results.filter((r) => r.status === 'FAIL').length
    const totalDuration = Math.round(performance.now() - this.startTime)

    const green = '\x1b[32m'
    const red = '\x1b[31m'
    const bold = '\x1b[1m'
    const reset = '\x1b[0m'
    const gray = '\x1b[90m'

    console.log(`${gray}────────────────────────────────────────────────────────────────────────${reset}`)
    console.log(
      `  Total: ${bold}${total}${reset} | Passed: ${green}${bold}${passed}${reset} | Failed: ${
        failed > 0 ? red + bold + failed : '0'
      }${reset} | Duration: ${totalDuration}ms`
    )

    if (failed > 0) {
      console.log(`  Status: ${red}${bold}✗ SOME TESTS FAILED${reset}\n`)
      return false
    } else {
      console.log(`  Status: ${green}${bold}✓ ALL TESTS PASSED${reset}\n`)
      return true
    }
  }
}
