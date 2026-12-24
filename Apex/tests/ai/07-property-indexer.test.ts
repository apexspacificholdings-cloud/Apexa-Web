import assert from 'assert'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { computeRetryDelaySeconds } from '../../src/lib/ai/propertyImageIndexer'

export async function runPhase7IndexerTests(): Promise<boolean> {
  const reporter = new SuiteReporter('AI PHASE 7: PROPERTY IMAGE INDEXER RETRY BACKOFF')

  await reporter.runTest('computeRetryDelaySeconds scales quadratically (1m -> 4m -> 9m)', async () => {
    assert.strictEqual(computeRetryDelaySeconds(0), 60)
    assert.strictEqual(computeRetryDelaySeconds(1), 60)
    assert.strictEqual(computeRetryDelaySeconds(2), 240)
    assert.strictEqual(computeRetryDelaySeconds(3), 540)
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runPhase7IndexerTests()
    .then((passed) => process.exit(passed ? 0 : 1))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}
