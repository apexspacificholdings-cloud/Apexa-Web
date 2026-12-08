import { NextResponse } from 'next/server'
import { getLiveUsdPerUnitRates } from '@/lib/fx'

export const dynamic = 'force-dynamic'

export async function GET() {
  const fx = await getLiveUsdPerUnitRates()
  return NextResponse.json(fx)
}
