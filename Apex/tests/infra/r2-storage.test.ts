import { enforceTestSafety } from '../helpers/safety-guard'
import { SuiteReporter, isDirectExecution } from '../helpers/reporter'
import { r2, R2_BUCKET_NAME, isR2Configured } from '../../src/lib/r2'
import { HeadBucketCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

export async function runR2StorageTests(): Promise<boolean> {
  await enforceTestSafety('R2 Cloud Storage Suite')
  const reporter = new SuiteReporter('INFRASTRUCTURE: CLOUDFLARE R2 STORAGE')

  await reporter.runTest('R2 Environment Credentials Present', () => {
    if (!isR2Configured()) {
      throw new Error('R2 credentials (ACCOUNT_ID, ACCESS_KEY_ID, SECRET_ACCESS_KEY) are missing in .env')
    }
  })

  await reporter.runTest(`Bucket Connectivity (${R2_BUCKET_NAME})`, async () => {
    await r2.send(new HeadBucketCommand({ Bucket: R2_BUCKET_NAME }))
  })

  await reporter.runTest('Presigned Upload URL Generation', async () => {
    const testKey = `_test/connectivity-probe-${Date.now()}.txt`
    const command = new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: testKey,
      ContentType: 'text/plain',
    })
    const presignedUrl = await getSignedUrl(r2, command, { expiresIn: 60 })
    if (!presignedUrl || !presignedUrl.startsWith('https://')) {
      throw new Error(`Invalid presigned URL generated: ${presignedUrl}`)
    }
  })

  return reporter.printSummary()
}

if (isDirectExecution(import.meta.url)) {
  runR2StorageTests()
    .then((success) => process.exit(success ? 0 : 1))
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}
