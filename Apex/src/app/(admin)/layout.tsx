import type { Metadata } from 'next'
import { Suspense } from 'react'
import AdminShell from '@/components/admin/AdminShell'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export const metadata: Metadata = {
  title: 'Admin Portal | Apex Pacific Holdings',
  description: 'Apex Pacific Holdings Administration and Content Management Portal',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
      'max-video-preview': -1,
      'max-image-preview': 'none',
      'max-snippet': -1,
    },
  },
}

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <Suspense fallback={<div className="admin-portal min-h-screen bg-[#A3B4C4]" />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  )
}
