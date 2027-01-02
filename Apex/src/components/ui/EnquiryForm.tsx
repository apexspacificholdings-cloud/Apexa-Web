'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, ArrowRight } from 'lucide-react'
import { ShineBorder } from '@/components/ui/ShineBorder'

export function EnquiryForm({
  propertyName,
  propertyId,
}: {
  propertyName: string
  propertyId?: string
}) {
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [consentGiven, setConsentGiven] = useState(false)
  const [refId, setRefId] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!consentGiven) return
    setLoading(true)
    const form = e.currentTarget
    const formData = new FormData(form)

    const rawPhone = (formData.get('phone') as string) || ''
    // Ensure international format
    const formattedPhone = rawPhone.startsWith('+') ? rawPhone : `+${rawPhone.replace(/\D/g, '') || '971500000000'}`

    try {
      const response = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          name: formData.get('name'),
          email: formData.get('email'),
          phone: formattedPhone,
          service: 'Luxury Villas',
          message: `Private Residence Enquiry for ${propertyName}`,
          consent: consentGiven,
          propertyId: propertyId || undefined,
        }),
      })

      const data = await response.json()
      if (data?.enquiryId) {
        setRefId(data.enquiryId)
      }
    } catch (err) {
      console.warn('Enquiry dispatch error:', err)
    } finally {
      setLoading(false)
      setSubmitted(true)
    }
  }

  if (submitted) {
    return (
      <div className="py-8 text-center sm:text-left">
        <div className="w-10 h-10 rounded-full border border-sky-400 bg-sky-400/10 flex items-center justify-center mb-4 mx-auto sm:mx-0">
          <Check size={18} className="text-sky-400" strokeWidth={2} />
        </div>
        <p className="text-white font-serif text-xl mb-1">Enquiry Registered</p>
        <p className="text-[#94A3B8] text-xs leading-relaxed mb-4">
          Our team will be in touch confidentially within one working day regarding {propertyName}.
        </p>
        {refId && (
          <div className="inline-block px-3 py-1 rounded bg-white/[0.04] border border-white/10 font-mono text-[10px] text-[#7DD3FC]">
            REF: {refId}
          </div>
        )}
      </div>
    )
  }

  return (
    <ShineBorder
      staticBorderClassName="border border-[#242D42]"
    >
      <form onSubmit={handleSubmit} className="space-y-4 rounded-[inherit] bg-[#0D111C] p-5 sm:p-6">
      <p className="font-mono text-xs uppercase tracking-wider text-[#7DD3FC] mb-2">
        Enquire about {propertyName}
      </p>
      {Array.from(
        [
          ['name', 'Full Name', 'text', 'Your name'],
          ['email', 'Email Address', 'email', 'name@example.com'],
          ['phone', 'Phone (+Country Code)', 'tel', '+971 50 123 4567'],
        ]
      ).map(([name, label, type, placeholder]) => (
        <div key={name} className="flex flex-col gap-1.5">
          <label htmlFor={`enquiry-${name}`} className="font-mono text-[11px] uppercase tracking-wider text-[#F8F6F2]">
            {label}
          </label>
          <input
            id={`enquiry-${name}`}
            type={type}
            name={name}
            required
            placeholder={placeholder}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#F1F3F8] border border-[#CBD5E1] text-[#050A1B] text-xs placeholder:text-[#64748B] focus:outline-none focus:border-[#60A5FA] transition-colors"
          />
        </div>
      ))}

      <div className="flex items-start gap-2 pt-1">
        <input
          id="enquiry-consent"
          type="checkbox"
          required
          checked={consentGiven}
          onChange={(e) => setConsentGiven(e.target.checked)}
          className="mt-0.5 w-3.5 h-3.5 rounded border-[#242D42] bg-[#141A29] text-[#D8DCE8] focus:ring-0 cursor-pointer"
        />
        <label htmlFor="enquiry-consent" className="text-[10.5px] text-[#F8F6F2] leading-tight cursor-pointer">
          I confirm I am 18+ and consent to Apex contacting me confidentially regarding {propertyName} under our{' '}
          <Link href="/privacy-policy" className="text-[#D8DCE8] hover:underline">
            Privacy Policy
          </Link>.
        </label>
      </div>

      <button
        type="submit"
        disabled={loading || !consentGiven}
        className="w-full py-3 rounded-full bg-[#D8DCE8] text-[#050A1B] text-xs font-mono tracking-widest uppercase hover:bg-[#E8EBF2] transition-colors duration-300 mt-2 font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-md"
      >
        {loading ? 'Submitting...' : 'Register Private Interest'}
      </button>

      <div className="pt-2 text-center">
        <Link
          href={`/contact?propertyId=${propertyId || ''}&propertyName=${encodeURIComponent(propertyName)}`}
          className="inline-flex items-center gap-1.5 text-[11px] font-mono text-sky-400/80 hover:text-sky-300 transition-colors"
        >
          <span>Connect via full advisory desk</span>
          <ArrowRight size={11} />
        </Link>
      </div>
    </form>
    </ShineBorder>
  )
}
