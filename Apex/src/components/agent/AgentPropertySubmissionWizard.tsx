'use client'

import React, { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  Building,
  Film,
  FileCheck,
  Calculator,
  ArrowRight,
  ArrowLeft,
  Check,
  AlertCircle,
  Plus,
  Trash2,
  ShieldCheck,
  DollarSign,
  Info,
} from 'lucide-react'
import AgentNavbar from './AgentNavbar'
import { calculateListingFinancials } from '@/lib/agent/financialCalculator'

interface AgentPropertySubmissionWizardProps {
  agent: {
    id: string
    agentCode: string
    name: string
    verificationStatus: string
    defaultCommissionPct: number
  }
}

export default function AgentPropertySubmissionWizard({
  agent,
}: AgentPropertySubmissionWizardProps) {
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState<number>(1)
  const [loading, setLoading] = useState<boolean>(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successResult, setSuccessResult] = useState<any | null>(null)

  // Step 1: Specs & Location
  const [name, setName] = useState('')
  const [cardLabel, setCardLabel] = useState('Private Mandate')
  const [tagline, setTagline] = useState('')
  const [type, setType] = useState('Villa')
  const [cityName, setCityName] = useState('Dubai')
  const [locationLine, setLocationLine] = useState('')
  const [bedroomsCount, setBedroomsCount] = useState('4')
  const [bathroomsCount, setBathroomsCount] = useState('5')
  const [areaNumeric, setAreaNumeric] = useState('5500')
  const [areaUnit, setAreaUnit] = useState('sqft')
  const [mapUrl, setMapUrl] = useState('')

  // Step 2: Media
  const [mainVideoUrl, setMainVideoUrl] = useState('')
  const [description, setDescription] = useState('')
  const [imageUrls, setImageUrls] = useState<string[]>([''])

  // Step 3: Legal & Due Diligence
  const [mandateType, setMandateType] = useState<'EXCLUSIVE' | 'OPEN' | 'OFF_MARKET_PRIVATE'>('EXCLUSIVE')
  const [titleDeedUrl, setTitleDeedUrl] = useState('')
  const [agreementDocUrl, setAgreementDocUrl] = useState('')

  // Step 4: Financials & Calculator
  const [askingCurrency, setAskingCurrency] = useState('AED')
  const [ownerExpectedPrice, setOwnerExpectedPrice] = useState('15000000')
  const [agentCommissionPct, setAgentCommissionPct] = useState(String(agent.defaultCommissionPct || 2.00))
  const apexCommissionPct = 2.00 // Fixed platform fee

  // Dynamic live calculation
  const calculatedFinancials = useMemo(() => {
    try {
      const net = parseFloat(ownerExpectedPrice) || 0
      const agentPct = parseFloat(agentCommissionPct) || 2.00
      return calculateListingFinancials(net, agentPct, apexCommissionPct, askingCurrency)
    } catch {
      return null
    }
  }, [ownerExpectedPrice, agentCommissionPct, askingCurrency])

  function addImageField() {
    setImageUrls([...imageUrls, ''])
  }

  function updateImageField(index: number, val: string) {
    const updated = [...imageUrls]
    updated[index] = val
    setImageUrls(updated)
  }

  function removeImageField(index: number) {
    if (imageUrls.length <= 1) {
      setImageUrls([''])
      return
    }
    setImageUrls(imageUrls.filter((_, i) => i !== index))
  }

  function validateStep(step: number): boolean {
    setErrorMessage(null)
    if (step === 1) {
      if (!name.trim()) {
        setErrorMessage('Property name / title is required.')
        return false
      }
      if (!cityName.trim()) {
        setErrorMessage('City name is required.')
        return false
      }
    }
    if (step === 3) {
      if (!titleDeedUrl.trim()) {
        setErrorMessage('Confidential Title Deed / Ownership proof URL is required for compliance.')
        return false
      }
    }
    if (step === 4) {
      const net = parseFloat(ownerExpectedPrice)
      if (!net || isNaN(net) || net <= 0) {
        setErrorMessage('A valid owner net expected price is required.')
        return false
      }
      const agentPct = parseFloat(agentCommissionPct)
      if (isNaN(agentPct) || agentPct + apexCommissionPct >= 100) {
        setErrorMessage('Commission percentage is invalid or exceeds 100%.')
        return false
      }
    }
    return true
  }

  function handleNext() {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => Math.min(4, prev + 1))
    }
  }

  function handleBack() {
    setErrorMessage(null)
    setCurrentStep((prev) => Math.max(1, prev - 1))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validateStep(4)) return

    setLoading(true)
    setErrorMessage(null)

    try {
      const filteredImages = imageUrls
        .filter((url) => url && url.trim())
        .map((url, i) => ({
          url: url.trim(),
          isCover: i === 0,
          alt: `${name.trim()} View ${i + 1}`,
        }))

      const confidentialDocs = [
        {
          title: 'Title Deed / Ownership Certificate',
          documentType: 'TITLE_DEED',
          url: titleDeedUrl.trim(),
        },
      ]
      if (agreementDocUrl.trim()) {
        confidentialDocs.push({
          title: 'Brokerage Mandate Agreement',
          documentType: 'MANDATE_AGREEMENT',
          url: agreementDocUrl.trim(),
        })
      }

      const payload = {
        name: name.trim(),
        cardLabel: cardLabel.trim(),
        tagline: tagline.trim() || undefined,
        type,
        cityName: cityName.trim(),
        locationLine: locationLine.trim() || undefined,
        bedroomsCount: parseInt(bedroomsCount, 10) || undefined,
        bathroomsCount: parseFloat(bathroomsCount) || undefined,
        areaNumeric: parseFloat(areaNumeric) || undefined,
        areaUnit,
        mapUrl: mapUrl.trim() || undefined,
        description: description.trim() || undefined,
        mainVideoUrl: mainVideoUrl.trim() || undefined,
        images: filteredImages,
        mandateType,
        confidentialDocs,
        askingCurrency,
        ownerExpectedPrice: parseFloat(ownerExpectedPrice),
        agentCommissionPct: parseFloat(agentCommissionPct),
      }

      const res = await fetch('/api/agent/properties/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit property listing.')
      }

      setSuccessResult(data)
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred during property submission.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FBF9F6] text-[#0B1320] flex flex-col font-sans">
      <AgentNavbar
        agentCode={agent.agentCode}
        name={agent.name}
        verificationStatus={agent.verificationStatus}
      />

      <main className="max-w-4xl w-full mx-auto p-4 sm:p-8 space-y-6 flex-1">
        {/* Step Indicator */}
        <div className="bg-white rounded-xl border border-[#0B1320]/10 p-4 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between text-xs">
            <div className={`flex items-center gap-2 ${currentStep >= 1 ? 'font-semibold text-[#0B1320]' : 'text-[#0B1320]/40'}`}>
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${currentStep >= 1 ? 'bg-[#0B1320] text-white' : 'bg-[#0B1320]/10 text-[#0B1320]/60'}`}>
                1
              </span>
              <span className="hidden sm:inline">1. Specs & Location</span>
            </div>

            <div className={`h-0.5 flex-1 mx-2 sm:mx-4 ${currentStep >= 2 ? 'bg-[#0B1320]' : 'bg-[#0B1320]/10'}`} />

            <div className={`flex items-center gap-2 ${currentStep >= 2 ? 'font-semibold text-[#0B1320]' : 'text-[#0B1320]/40'}`}>
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${currentStep >= 2 ? 'bg-[#0B1320] text-white' : 'bg-[#0B1320]/10 text-[#0B1320]/60'}`}>
                2
              </span>
              <span className="hidden sm:inline">2. Media Assets</span>
            </div>

            <div className={`h-0.5 flex-1 mx-2 sm:mx-4 ${currentStep >= 3 ? 'bg-[#0B1320]' : 'bg-[#0B1320]/10'}`} />

            <div className={`flex items-center gap-2 ${currentStep >= 3 ? 'font-semibold text-[#0B1320]' : 'text-[#0B1320]/40'}`}>
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${currentStep >= 3 ? 'bg-[#0B1320] text-white' : 'bg-[#0B1320]/10 text-[#0B1320]/60'}`}>
                3
              </span>
              <span className="hidden sm:inline">3. Legal Mandate</span>
            </div>

            <div className={`h-0.5 flex-1 mx-2 sm:mx-4 ${currentStep >= 4 ? 'bg-[#0B1320]' : 'bg-[#0B1320]/10'}`} />

            <div className={`flex items-center gap-2 ${currentStep >= 4 ? 'font-semibold text-[#0B1320]' : 'text-[#0B1320]/40'}`}>
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${currentStep >= 4 ? 'bg-[#0B1320] text-white' : 'bg-[#0B1320]/10 text-[#0B1320]/60'}`}>
                4
              </span>
              <span className="hidden sm:inline">4. Financials</span>
            </div>
          </div>
        </div>

        {errorMessage && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2 shadow-sm">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* SUCCESS MODAL */}
        {successResult && (
          <div className="bg-white rounded-2xl border border-[#0B1320]/10 shadow-lg p-8 sm:p-12 text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto border border-emerald-200">
              <Check className="w-8 h-8 text-emerald-600" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-serif text-[#0B1320]">
                Property Successfully Submitted for Review
              </h2>
              <p className="text-xs text-[#0B1320]/60 max-w-md mx-auto leading-relaxed">
                Your listing has been assigned status <strong className="text-[#0B1320] font-mono">PENDING_REVIEW</strong>. Apex Administration will inspect the media resolution, legal ownership papers, and financial commission splits before approving live publication.
              </p>
            </div>

            <div className="p-4 bg-[#0B1320]/[0.02] border border-[#0B1320]/10 rounded-xl text-left font-mono text-xs text-[#0B1320] space-y-2 max-w-md mx-auto">
              <div className="flex justify-between border-b border-[#0B1320]/10 pb-1.5">
                <span className="text-[#0B1320]/50 font-sans">Public Asking Price:</span>
                <span className="font-bold text-sky-900">{successResult.financials?.formattedDisplayPrice}</span>
              </div>
              <div className="flex justify-between border-b border-[#0B1320]/10 pb-1.5">
                <span className="text-[#0B1320]/50 font-sans">Owner Net Value:</span>
                <span>{askingCurrency} {parseFloat(ownerExpectedPrice).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#0B1320]/50 font-sans">Your Expected Commission:</span>
                <span className="font-bold text-emerald-800">{askingCurrency} {successResult.financials?.agentPayout?.toLocaleString()}</span>
              </div>
            </div>

            <div className="pt-4 flex items-center justify-center gap-3">
              <Link
                href="/agent/properties"
                className="px-5 py-2.5 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition shadow-sm"
              >
                View My Listings
              </Link>
              <Link
                href="/agent/dashboard"
                className="px-5 py-2.5 rounded-lg border border-[#0B1320]/20 text-[#0B1320] text-xs font-medium hover:bg-[#0B1320]/5 transition"
              >
                Return to Dashboard
              </Link>
            </div>
          </div>
        )}

        {/* WIZARD CARD */}
        {!successResult && (
          <div className="bg-white rounded-2xl border border-[#0B1320]/10 shadow-sm p-6 sm:p-10">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* STEP 1: Specs & Location */}
              {currentStep === 1 && (
                <div className="space-y-4">
                  <div className="border-b border-[#0B1320]/10 pb-4">
                    <h2 className="text-xl font-serif text-[#0B1320]">1. Property Specifications & Location</h2>
                    <p className="text-xs text-[#0B1320]/50 mt-0.5">
                      Enter the architectural and geographical details of the luxury residence.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                      Property Title / Residence Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. The Royal Palm Signature Villa"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#0B1320]/20 text-sm focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Card Label
                      </label>
                      <input
                        type="text"
                        value={cardLabel}
                        onChange={(e) => setCardLabel(e.target.value)}
                        placeholder="e.g. Private Mandate"
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Property Type
                      </label>
                      <select
                        value={type}
                        onChange={(e) => setType(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none bg-white"
                      >
                        <option value="Villa">Villa</option>
                        <option value="Penthouse">Penthouse</option>
                        <option value="Mansion">Mansion</option>
                        <option value="Commercial">Commercial</option>
                        <option value="Waterfront">Waterfront</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Operating City *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Dubai, London, Tbilisi"
                        value={cityName}
                        onChange={(e) => setCityName(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Bedrooms
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={bedroomsCount}
                        onChange={(e) => setBedroomsCount(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Bathrooms
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={bathroomsCount}
                        onChange={(e) => setBathroomsCount(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Built-up Area
                      </label>
                      <input
                        type="number"
                        value={areaNumeric}
                        onChange={(e) => setAreaNumeric(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Unit
                      </label>
                      <select
                        value={areaUnit}
                        onChange={(e) => setAreaUnit(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none bg-white"
                      >
                        <option value="sqft">sqft</option>
                        <option value="sqm">sqm</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                      Location / Neighborhood Line
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Palm Jumeirah Frond N, Dubai, UAE"
                      value={locationLine}
                      onChange={(e) => setLocationLine(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* STEP 2: Media Assets */}
              {currentStep === 2 && (
                <div className="space-y-4">
                  <div className="border-b border-[#0B1320]/10 pb-4">
                    <h2 className="text-xl font-serif text-[#0B1320]">2. Media Assets & Video Tour</h2>
                    <p className="text-xs text-[#0B1320]/50 mt-0.5">
                      Provide high-resolution video and photo assets. High quality media accelerates compliance approval.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                      Cinematic Video Tour URL (YouTube, Vimeo, Cloudflare)
                    </label>
                    <input
                      type="text"
                      placeholder="https://..."
                      value={mainVideoUrl}
                      onChange={(e) => setMainVideoUrl(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70">
                        High-Resolution Photo URLs (First image is Cover)
                      </label>
                      <button
                        type="button"
                        onClick={addImageField}
                        className="inline-flex items-center gap-1 text-xs text-sky-700 hover:text-sky-900 font-medium"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Image Link
                      </button>
                    </div>

                    <div className="space-y-2">
                      {imageUrls.map((url, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder={i === 0 ? "Cover Photo URL (https://...)" : `Gallery Photo ${i + 1} URL (https://...)`}
                            value={url}
                            onChange={(e) => updateImageField(i, e.target.value)}
                            className="flex-1 px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => removeImageField(i)}
                            className="p-2 text-[#0B1320]/40 hover:text-rose-600 transition"
                            title="Remove Photo"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                      Architectural Overview & Description
                    </label>
                    <textarea
                      rows={4}
                      placeholder="Describe the architectural highlights, private amenities, and bespoke finishes..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* STEP 3: Legal Due Diligence */}
              {currentStep === 3 && (
                <div className="space-y-4">
                  <div className="border-b border-[#0B1320]/10 pb-4">
                    <h2 className="text-xl font-serif text-[#0B1320]">3. Mandate Agreement & Legal Due Diligence</h2>
                    <p className="text-xs text-[#0B1320]/50 mt-0.5">
                      Confidential legal verification. These documents are stored privately and never published publicly.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                      Brokerage Mandate Exclusivity Type *
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div
                        onClick={() => setMandateType('EXCLUSIVE')}
                        className={`p-4 rounded-xl border cursor-pointer transition ${mandateType === 'EXCLUSIVE' ? 'border-[#0B1320] bg-[#0B1320]/5 font-semibold' : 'border-[#0B1320]/15'}`}
                      >
                        <div className="text-xs font-medium text-[#0B1320]">Exclusive Mandate</div>
                        <p className="text-[11px] text-[#0B1320]/60 mt-1">Exclusive selling rights with Apex.</p>
                      </div>

                      <div
                        onClick={() => setMandateType('OPEN')}
                        className={`p-4 rounded-xl border cursor-pointer transition ${mandateType === 'OPEN' ? 'border-[#0B1320] bg-[#0B1320]/5 font-semibold' : 'border-[#0B1320]/15'}`}
                      >
                        <div className="text-xs font-medium text-[#0B1320]">Open Listing</div>
                        <p className="text-[11px] text-[#0B1320]/60 mt-1">Multiple marketing brokers authorized.</p>
                      </div>

                      <div
                        onClick={() => setMandateType('OFF_MARKET_PRIVATE')}
                        className={`p-4 rounded-xl border cursor-pointer transition ${mandateType === 'OFF_MARKET_PRIVATE' ? 'border-[#0B1320] bg-[#0B1320]/5 font-semibold' : 'border-[#0B1320]/15'}`}
                      >
                        <div className="text-xs font-medium text-[#0B1320]">Off-Market Private</div>
                        <p className="text-[11px] text-[#0B1320]/60 mt-1">Shown only to vetted buyers under NDA.</p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                      Title Deed / Ownership Certificate URL *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Secure document link (PDF or JPG)"
                      value={titleDeedUrl}
                      onChange={(e) => setTitleDeedUrl(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                    />
                    <p className="text-[11px] text-[#0B1320]/50 mt-1">
                      Confidential title deed scan for seller identity and ownership verification.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                      Brokerage Mandate Agreement Document URL (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="Document link to signed broker mandate agreement"
                      value={agreementDocUrl}
                      onChange={(e) => setAgreementDocUrl(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* STEP 4: Financial Calculator */}
              {currentStep === 4 && (
                <div className="space-y-6">
                  <div className="border-b border-[#0B1320]/10 pb-4">
                    <h2 className="text-xl font-serif text-[#0B1320]">4. Interactive Financial & Commission Calculator</h2>
                    <p className="text-xs text-[#0B1320]/50 mt-0.5">
                      Enter the owner's net payout requirements and your agreed commission. The public asking price is calculated automatically.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Currency
                      </label>
                      <select
                        value={askingCurrency}
                        onChange={(e) => setAskingCurrency(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none bg-white font-mono font-semibold"
                      >
                        <option value="AED">AED (UAE Dirham)</option>
                        <option value="USD">USD (US Dollar)</option>
                        <option value="EUR">EUR (Euro)</option>
                        <option value="INR">INR (Indian Rupee)</option>
                        <option value="GBP">GBP (British Pound)</option>
                        <option value="GEL">GEL (Georgian Lari)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Owner Expected Net Price *
                      </label>
                      <input
                        type="number"
                        required
                        min="1"
                        value={ownerExpectedPrice}
                        onChange={(e) => setOwnerExpectedPrice(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none font-mono"
                      />
                      <p className="text-[11px] text-[#0B1320]/50 mt-1">What the seller receives in hand.</p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Your Commission Cut (%)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="90"
                        value={agentCommissionPct}
                        onChange={(e) => setAgentCommissionPct(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none font-mono"
                      />
                      <p className="text-[11px] text-[#0B1320]/50 mt-1">Your broker percentage.</p>
                    </div>
                  </div>

                  {/* LIVE CALCULATION BREAKDOWN PANEL */}
                  {calculatedFinancials && (
                    <div className="p-6 bg-[#0B1320]/[0.02] border border-[#0B1320]/15 rounded-2xl space-y-4 font-mono text-xs text-[#0B1320]">
                      <div className="flex items-center gap-2 text-sm font-serif font-semibold text-[#0B1320] border-b border-[#0B1320]/10 pb-2">
                        <Calculator className="w-4 h-4 text-sky-700" />
                        Audited Financial & Settlement Structure
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-3 bg-white rounded-lg border border-[#0B1320]/10">
                          <span className="text-[#0B1320]/50 block font-sans text-[11px]">Owner Net Payout:</span>
                          <span className="text-base font-bold text-[#0B1320]">
                            {askingCurrency} {calculatedFinancials.ownerNetPrice.toLocaleString()}
                          </span>
                        </div>

                        <div className="p-3 bg-white rounded-lg border border-[#0B1320]/10">
                          <span className="text-[#0B1320]/50 block font-sans text-[11px]">Your Broker Cut ({calculatedFinancials.agentCommissionPct}%):</span>
                          <span className="text-base font-bold text-emerald-800">
                            {askingCurrency} {calculatedFinancials.agentPayout.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-3 bg-white rounded-lg border border-[#0B1320]/10">
                          <span className="text-[#0B1320]/50 block font-sans text-[11px]">Apex Platform Fee ({apexCommissionPct}%):</span>
                          <span className="text-base font-bold text-[#0B1320]">
                            {askingCurrency} {calculatedFinancials.apexPayout.toLocaleString()}
                          </span>
                        </div>

                        <div className="p-3 bg-sky-50 rounded-lg border border-sky-200">
                          <span className="text-sky-800 block font-sans text-[11px] font-semibold">Calculated Public Asking Price:</span>
                          <span className="text-lg font-bold text-sky-950">
                            {calculatedFinancials.formattedDisplayPrice}
                          </span>
                          <div className="text-[10px] text-sky-700 font-sans mt-0.5">
                            Exact: {askingCurrency} {calculatedFinancials.publicListingPrice.toLocaleString()}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-[#0B1320]/60 font-sans pt-1">
                        <Info className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                        Formula: Owner Net / (1 - (Agent% + Apex%)). All payouts balance cleanly with 0% margin loss.
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* NAV CONTROLS */}
              <div className="flex items-center justify-between pt-6 border-t border-[#0B1320]/10">
                {currentStep > 1 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#0B1320]/20 text-xs font-medium text-[#0B1320] hover:bg-[#0B1320]/5 transition"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back
                  </button>
                ) : (
                  <div />
                )}

                {currentStep < 4 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition shadow-sm"
                  >
                    Next Step
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? 'Submitting for Review...' : 'Submit Property for Review'}
                    <Check className="w-4 h-4" />
                  </button>
                )}
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  )
}
