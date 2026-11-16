import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const docsUrl = new URL('/docs', request.url)
  return NextResponse.redirect(docsUrl)
}
