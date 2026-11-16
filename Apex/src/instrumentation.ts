export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { logStartupConnectivity } = await import('@/lib/connectivity')
    // Run asynchronously without blocking server initialization
    logStartupConnectivity().catch((err) => {
      console.error('[Startup Connectivity Check Error]:', err)
    })
  }
}
