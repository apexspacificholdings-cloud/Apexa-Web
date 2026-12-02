import React, { Suspense } from 'react'
import LeadMessagesClient from '@/components/admin/leads/LeadMessagesClient'

export const dynamic = 'force-dynamic'

export default function AdminLeadMessagesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-gray-500">Loading messages...</div>}>
      <LeadMessagesClient />
    </Suspense>
  )
}
