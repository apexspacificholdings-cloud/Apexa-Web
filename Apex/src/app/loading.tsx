'use client'

import { OrbitalLoader } from '@/components/ui/orbital-loader'

export default function Loading() {
  return (
    <div className="fixed inset-0 z-[9999] bg-[#FBF9F6] text-[#0B1325] dark:bg-[#040A1C] dark:text-[#FFFFFF] flex flex-col items-center justify-center pointer-events-auto select-none transition-colors">
      <OrbitalLoader size="md" message="Apex Pacific Holdings" messagePlacement="bottom" />
    </div>
  )
}
