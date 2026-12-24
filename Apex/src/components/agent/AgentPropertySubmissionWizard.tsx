'use client'

import React, { useState, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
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
  UploadCloud,
  Video,
  Image as ImageIcon,
  ExternalLink,
  RefreshCw,
  X,
  FileText,
  Smartphone,
  Monitor,
  Sparkles,
  RotateCcw,
} from 'lucide-react'
import AgentLayoutShell from './AgentLayoutShell'
import { calculateListingFinancials } from '@/lib/agent/financialCalculator'
import { useAiStatus } from '@/hooks/useAiStatus'
import { ApexAiLogoIcon, APEX_AI_BUTTON_CLASS, APEX_AI_BUTTON_STYLE } from '@/components/ai/ApexAiButton'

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
  const aiStatus = useAiStatus()
  const [currentStep, setCurrentStep] = useState<number>(1)
  const [loading, setLoading] = useState<boolean>(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successResult, setSuccessResult] = useState<any | null>(null)

  // Step 1: Specs & Location
  const [name, setName] = useState('')
  const [cardLabel, setCardLabel] = useState('Private Mandate')
  const [tagline, setTagline] = useState('')
  const [type, setType] = useState('Villa')
  const [cityName, setCityName] = useState('')
  const [locationLine, setLocationLine] = useState('')
  const [bedroomsCount, setBedroomsCount] = useState('')
  const [bathroomsCount, setBathroomsCount] = useState('')
  const [areaNumeric, setAreaNumeric] = useState('')
  const [areaUnit, setAreaUnit] = useState('sqft')
  const [mapUrl, setMapUrl] = useState('')

  // Step 2: Media
  // Horizontal video (Desktop 16:9)
  const [mainVideoUrl, setMainVideoUrl] = useState('')
  const [mainVideoFilename, setMainVideoFilename] = useState('')
  const [videoUploadingDesktop, setVideoUploadingDesktop] = useState(false)
  const [showManualDesktopVideo, setShowManualDesktopVideo] = useState(false)

  // Vertical video (Mobile 9:16)
  const [mainVideoMobileUrl, setMainVideoMobileUrl] = useState('')
  const [mainVideoMobileFilename, setMainVideoMobileFilename] = useState('')
  const [videoUploadingMobile, setVideoUploadingMobile] = useState(false)
  const [showManualMobileVideo, setShowManualMobileVideo] = useState(false)

  // Photos: Array of uploaded / manual images
  const [photos, setPhotos] = useState<
    Array<{ id: string; url: string; filename: string; alt?: string; isCover: boolean }>
  >([])
  const [photosUploading, setPhotosUploading] = useState(false)
  const [manualPhotoUrl, setManualPhotoUrl] = useState('')
  const [showManualPhotoInput, setShowManualPhotoInput] = useState(false)

  const [description, setDescription] = useState('')
  const [aiGeneratingCopy, setAiGeneratingCopy] = useState(false)
  const [aiCopyUndo, setAiCopyUndo] = useState<{
    type: string
    tagline: string
    description: string
  } | null>(null)
  const [analyzingPhotoId, setAnalyzingPhotoId] = useState<string | null>(null)
  const [aiNotice, setAiNotice] = useState<string | null>(null)

  // Step 3: Legal & Due Diligence - 4 Categories
  const [mandateType, setMandateType] = useState<'EXCLUSIVE' | 'OPEN' | 'OFF_MARKET_PRIVATE'>('EXCLUSIVE')

  // 01: Property Ownership Document (Required)
  const [hasDoc1, setHasDoc1] = useState(false)
  const [doc1Url, setDoc1Url] = useState('')
  const [doc1Filename, setDoc1Filename] = useState('')
  const [doc1Uploading, setDoc1Uploading] = useState(false)
  const [showManualDoc1, setShowManualDoc1] = useState(false)
  const doc1InputRef = useRef<HTMLInputElement | null>(null)

  // 02: Property Owner ID (Required)
  const [hasDoc2, setHasDoc2] = useState(false)
  const [doc2Url, setDoc2Url] = useState('')
  const [doc2Filename, setDoc2Filename] = useState('')
  const [doc2Uploading, setDoc2Uploading] = useState(false)
  const [showManualDoc2, setShowManualDoc2] = useState(false)
  const doc2InputRef = useRef<HTMLInputElement | null>(null)

  // 03: Marketing Authorisation (Required)
  const [hasDoc3, setHasDoc3] = useState(false)
  const [doc3Url, setDoc3Url] = useState('')
  const [doc3Filename, setDoc3Filename] = useState('')
  const [doc3Uploading, setDoc3Uploading] = useState(false)
  const [showManualDoc3, setShowManualDoc3] = useState(false)
  const doc3InputRef = useRef<HTMLInputElement | null>(null)

  // 04: Additional Representative Authorisation (Conditional)
  const [hasDoc4, setHasDoc4] = useState(false)
  const [doc4Url, setDoc4Url] = useState('')
  const [doc4Filename, setDoc4Filename] = useState('')
  const [doc4Uploading, setDoc4Uploading] = useState(false)
  const [showManualDoc4, setShowManualDoc4] = useState(false)
  const doc4InputRef = useRef<HTMLInputElement | null>(null)

  // File input refs
  const desktopVideoInputRef = useRef<HTMLInputElement | null>(null)
  const mobileVideoInputRef = useRef<HTMLInputElement | null>(null)
  const photosInputRef = useRef<HTMLInputElement | null>(null)

  // Step 4: Financials (Owner expected net price only; Admin sets both Agent & Company commissions after verification)
  const [askingCurrency, setAskingCurrency] = useState('AED')
  const [ownerExpectedPrice, setOwnerExpectedPrice] = useState('')

  // Live preview of owner net price (commissions are added by Admin after document verification)
  const calculatedFinancials = useMemo(() => {
    try {
      const net = parseFloat(ownerExpectedPrice)
      if (!net || isNaN(net) || net <= 0) return null
      return calculateListingFinancials(net, 0, 0, askingCurrency)
    } catch {
      return null
    }
  }, [ownerExpectedPrice, askingCurrency])

  async function uploadMediaFile(file: File, category: string): Promise<{ url: string; filename: string }> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('category', category)

    const res = await fetch('/api/agent/properties/upload', {
      method: 'POST',
      body: formData,
    })

    const data = await res.json()
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to upload media file.')
    }

    return {
      url: data.url,
      filename: data.originalFilename || file.name,
    }
  }

  async function handleDesktopVideoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setVideoUploadingDesktop(true)
    setErrorMessage(null)

    try {
      const result = await uploadMediaFile(file, 'video_horizontal')
      setMainVideoUrl(result.url)
      setMainVideoFilename(result.filename)
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to upload horizontal desktop video.')
    } finally {
      setVideoUploadingDesktop(false)
      if (desktopVideoInputRef.current) desktopVideoInputRef.current.value = ''
    }
  }

  async function handleMobileVideoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setVideoUploadingMobile(true)
    setErrorMessage(null)

    try {
      const result = await uploadMediaFile(file, 'video_vertical')
      setMainVideoMobileUrl(result.url)
      setMainVideoMobileFilename(result.filename)
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to upload vertical mobile video.')
    } finally {
      setVideoUploadingMobile(false)
      if (mobileVideoInputRef.current) mobileVideoInputRef.current.value = ''
    }
  }

  async function handlePhotosSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files || files.length === 0) return
    setPhotosUploading(true)
    setErrorMessage(null)

    try {
      const newItems: Array<{ id: string; url: string; filename: string; isCover: boolean }> = []
      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        const result = await uploadMediaFile(file, 'photo')
        newItems.push({
          id: `photo_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 7)}`,
          url: result.url,
          filename: result.filename,
          isCover: photos.length === 0 && i === 0,
        })
      }
      setPhotos((prev) => {
        const hasExistingCover = prev.some((p) => p.isCover)
        if (!hasExistingCover && newItems.length > 0) {
          newItems[0].isCover = true
        }
        return [...prev, ...newItems]
      })
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to upload property photos.')
    } finally {
      setPhotosUploading(false)
      if (photosInputRef.current) photosInputRef.current.value = ''
    }
  }

  function handleSetCoverPhoto(photoId: string) {
    setPhotos((prev) =>
      prev.map((p) => ({
        ...p,
        isCover: p.id === photoId,
      }))
    )
  }

  function handleRemovePhoto(photoId: string) {
    setPhotos((prev) => {
      const remaining = prev.filter((p) => p.id !== photoId)
      if (remaining.length > 0 && !remaining.some((p) => p.isCover)) {
        remaining[0].isCover = true
      }
      return remaining
    })
  }

  function handleAddManualPhoto() {
    if (!manualPhotoUrl.trim()) return
    const url = manualPhotoUrl.trim()
    const isFirst = photos.length === 0
    setPhotos((prev) => [
      ...prev,
      {
        id: `photo_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        url,
        filename: 'External Photo Link',
        isCover: isFirst,
      },
    ])
    setManualPhotoUrl('')
    setShowManualPhotoInput(false)
  }

  async function handleDocSelect(e: React.ChangeEvent<HTMLInputElement>, docNum: 1 | 2 | 3 | 4) {
    const file = e.target.files?.[0]
    if (!file) return

    const setUploading = docNum === 1 ? setDoc1Uploading : docNum === 2 ? setDoc2Uploading : docNum === 3 ? setDoc3Uploading : setDoc4Uploading
    const setUrl = docNum === 1 ? setDoc1Url : docNum === 2 ? setDoc2Url : docNum === 3 ? setDoc3Url : setDoc4Url
    const setFilename = docNum === 1 ? setDoc1Filename : docNum === 2 ? setDoc2Filename : docNum === 3 ? setDoc3Filename : setDoc4Filename
    const ref = docNum === 1 ? doc1InputRef : docNum === 2 ? doc2InputRef : docNum === 3 ? doc3InputRef : doc4InputRef

    setUploading(true)
    setErrorMessage(null)

    try {
      const result = await uploadMediaFile(file, `doc_category_${docNum}`)
      setUrl(result.url)
      setFilename(result.filename)
    } catch (err: any) {
      setErrorMessage(err.message || `Failed to upload document category 0${docNum}.`)
    } finally {
      setUploading(false)
      if (ref.current) ref.current.value = ''
    }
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
      if (hasDoc1 && !doc1Url.trim()) {
        setErrorMessage('Property Ownership Document (Category 01) is marked required. Please upload or provide URL.')
        return false
      }
      if (hasDoc2 && !doc2Url.trim()) {
        setErrorMessage('Property Owner ID (Category 02) is marked required. Please upload or provide URL.')
        return false
      }
      if (hasDoc3 && !doc3Url.trim()) {
        setErrorMessage('Marketing Authorisation (Category 03) is marked required. Please upload or provide URL.')
        return false
      }
      if (hasDoc4 && !doc4Url.trim()) {
        setErrorMessage('Representative Authorisation (Category 04) is marked applicable. Please upload or toggle to No.')
        return false
      }
    }
    if (step === 4) {
      const net = parseFloat(ownerExpectedPrice)
      if (!net || isNaN(net) || net <= 0) {
        setErrorMessage('A valid owner net expected price is required.')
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

  const handleAiDraftPropertyCopy = async () => {
    if (!name.trim()) {
      setErrorMessage('Enter the Property Name in Step 1 before using Apex AI.')
      return
    }
    setAiGeneratingCopy(true)
    setAiNotice(null)
    setErrorMessage(null)
    try {
      const res = await fetch('/api/ai/generate-copy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-ai-portal': 'agent',
        },
        credentials: 'include',
        body: JSON.stringify({
          entity: 'property',
          fields: ['type', 'tagline', 'description'],
          context: {
            name: name.trim(),
            type: type.trim() || undefined,
            cityName: cityName.trim() || undefined,
            locationLine: locationLine.trim() || undefined,
            beds: bedroomsCount.trim() || undefined,
            baths: bathroomsCount.trim() || undefined,
            area: areaNumeric.trim() ? `${areaNumeric.trim()} ${areaUnit}` : undefined,
          },
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Failed to generate property copy.')

      setAiCopyUndo({ type, tagline, description })
      if (data.type) setType(data.type)
      if (data.tagline) setTagline(data.tagline)
      if (data.description) setDescription(data.description)
      setAiNotice('Apex AI drafted Property Type, Tagline & Description. Review before submitting.')
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to generate property copy.')
    } finally {
      setAiGeneratingCopy(false)
    }
  }

  const handleAnalyzePhoto = async (photoId: string, imageUrl: string) => {
    setAnalyzingPhotoId(photoId)
    setErrorMessage(null)
    try {
      const res = await fetch('/api/ai/analyze-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-ai-portal': 'agent',
        },
        credentials: 'include',
        body: JSON.stringify({
          imageUrl,
          context: {
            propertyName: name.trim() || undefined,
            cityName: cityName.trim() || undefined,
            type: type.trim() || undefined,
          },
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Failed to analyze photo.')
      setPhotos((prev) =>
        prev.map((p) => (p.id === photoId ? { ...p, alt: data.alt || p.alt } : p))
      )
      setAiNotice(`Analyzed photo: "${data.alt || 'Title updated'}".`)
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to analyze image.')
    } finally {
      setAnalyzingPhotoId(null)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validateStep(4)) return

    setLoading(true)
    setErrorMessage(null)

    try {
      const formattedImages = photos.map((p, idx) => ({
        url: p.url,
        isCover: p.isCover,
        alt: p.alt || `${name.trim()} View ${idx + 1}`,
      }))

      const confidentialDocs: any[] = []
      if (doc1Url.trim()) {
        confidentialDocs.push({
          title: 'Property Ownership Document',
          documentType: 'PROPERTY_OWNERSHIP_PROOF',
          url: doc1Url.trim(),
          filename: doc1Filename || undefined,
          isMandatory: true,
        })
      }
      if (doc2Url.trim()) {
        confidentialDocs.push({
          title: 'Property Owner ID',
          documentType: 'PROPERTY_OWNER_ID',
          url: doc2Url.trim(),
          filename: doc2Filename || undefined,
          isMandatory: true,
        })
      }
      if (doc3Url.trim()) {
        confidentialDocs.push({
          title: 'Marketing Authorisation',
          documentType: 'MARKETING_AUTHORISATION',
          url: doc3Url.trim(),
          filename: doc3Filename || undefined,
          isMandatory: true,
        })
      }
      if (doc4Url.trim()) {
        confidentialDocs.push({
          title: 'Additional Representative Authorisation',
          documentType: 'REPRESENTATIVE_AUTHORISATION',
          url: doc4Url.trim(),
          filename: doc4Filename || undefined,
          isMandatory: false,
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
        mainVideoMobileUrl: mainVideoMobileUrl.trim() || undefined,
        images: formattedImages,
        mandateType,
        confidentialDocs,
        askingCurrency,
        ownerExpectedPrice: parseFloat(ownerExpectedPrice),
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
    <AgentLayoutShell agent={agent}>
      <div className="max-w-5xl w-full mx-auto space-y-6">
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
                <span className="text-[#0B1320]/50 font-sans">Owner Net Value:</span>
                <span className="font-bold text-[#0B1320]">{askingCurrency} {parseFloat(ownerExpectedPrice).toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-b border-[#0B1320]/10 pb-1.5">
                <span className="text-[#0B1320]/50 font-sans">Agent & Company Commission:</span>
                <span className="font-sans font-semibold text-amber-800">Set by Admin after verification</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#0B1320]/50 font-sans">Public Asking Price:</span>
                <span className="font-sans font-medium text-sky-900">Calculated upon approval</span>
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
            <form
              onSubmit={handleSubmit}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'TEXTAREA') {
                  e.preventDefault()
                  if (currentStep < 4) {
                    handleNext()
                  }
                }
              }}
              className="space-y-6"
            >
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
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-sm focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Card Label
                      </label>
                      <input
                        type="text"
                        value={cardLabel}
                        onChange={(e) => setCardLabel(e.target.value)}
                        placeholder="e.g. Private Mandate"
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Property Type
                      </label>
                      <select
                        value={type}
                        onChange={(e) => setType(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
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
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Listing Currency *
                      </label>
                      <select
                        value={askingCurrency}
                        onChange={(e) => setAskingCurrency(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] font-mono font-semibold text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                      >
                        <option value="AED">AED (UAE Dirham)</option>
                        <option value="USD">USD (US Dollar)</option>
                        <option value="EUR">EUR (Euro)</option>
                        <option value="INR">INR (Indian Rupee)</option>
                        <option value="GBP">GBP (British Pound)</option>
                        <option value="GEL">GEL (Georgian Lari)</option>
                        <option value="SAR">SAR (Saudi Riyal)</option>
                        <option value="QAR">QAR (Qatari Riyal)</option>
                        <option value="SGD">SGD (Singapore Dollar)</option>
                        <option value="CHF">CHF (Swiss Franc)</option>
                        <option value="AUD">AUD (Australian Dollar)</option>
                        <option value="CAD">CAD (Canadian Dollar)</option>
                      </select>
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
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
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
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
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
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Unit
                      </label>
                      <select
                        value={areaUnit}
                        onChange={(e) => setAreaUnit(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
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
                      className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* STEP 2: Media Assets */}
              {currentStep === 2 && (
                <div className="space-y-6">
                  <div className="border-b border-[#0B1320]/10 pb-4">
                    <h2 className="text-xl font-serif text-[#0B1320]">2. Media Assets & Video Tours</h2>
                    <p className="text-xs text-[#0B1320]/50 mt-0.5">
                      Provide high-resolution video presentations and gallery photos. High quality media accelerates compliance approval.
                    </p>
                  </div>

                  {/* Dual Video Presentations: Horizontal (Desktop) & Vertical (Mobile) */}
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                        Cinematic Video Tours (Dual Resolution)
                      </label>
                      <p className="text-[11px] text-[#0B1320]/50 mb-3">
                        Upload or link two formats: horizontal for desktop full-width displays, and vertical for mobile and reels.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Slot 1: Horizontal Video (16:9 Desktop) */}
                      <div className="border border-[#0B1320]/15 rounded-xl p-4 bg-slate-50/50 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <Monitor className="w-4 h-4 text-sky-800" />
                            <span className="text-xs font-medium text-[#0B1320]">Horizontal Video (Desktop)</span>
                          </div>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-semibold">
                            16:9 Landscape
                          </span>
                        </div>

                        {mainVideoUrl ? (
                          <div className="p-3 bg-white rounded-lg border border-emerald-200 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-emerald-800 flex items-center gap-1.5 truncate">
                                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span className="truncate">{mainVideoFilename || 'Horizontal Video Attached'}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setMainVideoUrl('')
                                  setMainVideoFilename('')
                                }}
                                className="text-rose-600 hover:text-rose-800 text-xs shrink-0"
                              >
                                Replace
                              </button>
                            </div>
                            <a
                              href={mainVideoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-sky-700 hover:underline flex items-center gap-1 truncate"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span className="truncate">{mainVideoUrl}</span>
                            </a>
                          </div>
                        ) : videoUploadingDesktop ? (
                          <div className="py-6 text-center space-y-2 bg-white rounded-lg border border-dashed border-[#0B1320]/20">
                            <RefreshCw className="w-5 h-5 animate-spin text-sky-700 mx-auto" />
                            <p className="text-xs text-[#0B1320]/60">Uploading desktop video to secure storage...</p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <input
                              type="file"
                              ref={desktopVideoInputRef}
                              onChange={handleDesktopVideoSelect}
                              accept="video/mp4,video/webm,video/quicktime"
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => desktopVideoInputRef.current?.click()}
                              className="w-full py-3 px-4 rounded-lg bg-white border border-dashed border-[#0B1320]/25 hover:border-[#0B1320] transition text-xs font-medium text-[#0B1320] flex items-center justify-center gap-2 shadow-sm"
                            >
                              <UploadCloud className="w-4 h-4 text-[#0B1320]/60" />
                              Upload Horizontal Video from Explorer
                            </button>

                            <div className="text-center">
                              <button
                                type="button"
                                onClick={() => setShowManualDesktopVideo(!showManualDesktopVideo)}
                                className="text-[11px] text-sky-700 hover:underline font-medium"
                              >
                                {showManualDesktopVideo ? 'Hide URL input' : 'Or enter video URL (YouTube, Vimeo, Cloudflare)'}
                              </button>
                            </div>

                            {showManualDesktopVideo && (
                              <input
                                type="text"
                                placeholder="https://..."
                                value={mainVideoUrl}
                                onChange={(e) => {
                                  setMainVideoUrl(e.target.value)
                                  setMainVideoFilename('External Video Link')
                                }}
                                className="w-full px-3 py-1.5 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                              />
                            )}
                          </div>
                        )}
                      </div>

                      {/* Slot 2: Vertical Video (9:16 Mobile / Reel) */}
                      <div className="border border-[#0B1320]/15 rounded-xl p-4 bg-slate-50/50 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <Smartphone className="w-4 h-4 text-indigo-800" />
                            <span className="text-xs font-medium text-[#0B1320]">Vertical Video (Mobile Tour)</span>
                          </div>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-semibold">
                            9:16 Portrait / Reel
                          </span>
                        </div>

                        {mainVideoMobileUrl ? (
                          <div className="p-3 bg-white rounded-lg border border-emerald-200 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-emerald-800 flex items-center gap-1.5 truncate">
                                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span className="truncate">{mainVideoMobileFilename || 'Vertical Video Attached'}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setMainVideoMobileUrl('')
                                  setMainVideoMobileFilename('')
                                }}
                                className="text-rose-600 hover:text-rose-800 text-xs shrink-0"
                              >
                                Replace
                              </button>
                            </div>
                            <a
                              href={mainVideoMobileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-sky-700 hover:underline flex items-center gap-1 truncate"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span className="truncate">{mainVideoMobileUrl}</span>
                            </a>
                          </div>
                        ) : videoUploadingMobile ? (
                          <div className="py-6 text-center space-y-2 bg-white rounded-lg border border-dashed border-[#0B1320]/20">
                            <RefreshCw className="w-5 h-5 animate-spin text-indigo-700 mx-auto" />
                            <p className="text-xs text-[#0B1320]/60">Uploading vertical mobile video...</p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <input
                              type="file"
                              ref={mobileVideoInputRef}
                              onChange={handleMobileVideoSelect}
                              accept="video/mp4,video/webm,video/quicktime"
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => mobileVideoInputRef.current?.click()}
                              className="w-full py-3 px-4 rounded-lg bg-white border border-dashed border-[#0B1320]/25 hover:border-[#0B1320] transition text-xs font-medium text-[#0B1320] flex items-center justify-center gap-2 shadow-sm"
                            >
                              <UploadCloud className="w-4 h-4 text-[#0B1320]/60" />
                              Upload Vertical Video from Explorer
                            </button>

                            <div className="text-center">
                              <button
                                type="button"
                                onClick={() => setShowManualMobileVideo(!showManualMobileVideo)}
                                className="text-[11px] text-sky-700 hover:underline font-medium"
                              >
                                {showManualMobileVideo ? 'Hide URL input' : 'Or enter video URL (Cloudflare, Stream, Reel)'}
                              </button>
                            </div>

                            {showManualMobileVideo && (
                              <input
                                type="text"
                                placeholder="https://..."
                                value={mainVideoMobileUrl}
                                onChange={(e) => {
                                  setMainVideoMobileUrl(e.target.value)
                                  setMainVideoMobileFilename('External Mobile Video Link')
                                }}
                                className="w-full px-3 py-1.5 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* High-Resolution Property Photos Section */}
                  <div className="space-y-3 pt-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70">
                          High-Resolution Photo Gallery ({photos.length} photos)
                        </label>
                        <p className="text-[11px] text-[#0B1320]/50">
                          Select multiple images directly from your computer explorer. The first image or designated cover is featured on cards.
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowManualPhotoInput(!showManualPhotoInput)}
                          className="text-xs text-sky-700 hover:text-sky-900 font-medium"
                        >
                          {showManualPhotoInput ? 'Cancel URL' : '+ Add Image URL'}
                        </button>
                      </div>
                    </div>

                    {/* Manual Image URL Input Box */}
                    {showManualPhotoInput && (
                      <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                        <input
                          type="text"
                          placeholder="Paste image URL (https://...)"
                          value={manualPhotoUrl}
                          onChange={(e) => setManualPhotoUrl(e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-md border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:outline-none focus:ring-2 focus:ring-[#0B1320]/20"
                        />
                        <button
                          type="button"
                          onClick={handleAddManualPhoto}
                          className="px-3 py-1.5 rounded-md bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition"
                        >
                          Add Image
                        </button>
                      </div>
                    )}

                    {/* Drag-and-drop / File Explorer Upload Zone */}
                    <input
                      type="file"
                      ref={photosInputRef}
                      onChange={handlePhotosSelect}
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="hidden"
                    />

                    <div
                      onClick={() => photosInputRef.current?.click()}
                      className="border-2 border-dashed border-[#0B1320]/20 hover:border-[#0B1320] rounded-xl p-6 text-center cursor-pointer transition bg-slate-50/50 hover:bg-slate-50 space-y-2"
                    >
                      {photosUploading ? (
                        <div className="py-4 space-y-2">
                          <RefreshCw className="w-6 h-6 animate-spin text-sky-700 mx-auto" />
                          <p className="text-xs font-medium text-[#0B1320]">Uploading photos to secure storage...</p>
                        </div>
                      ) : (
                        <>
                          <div className="w-10 h-10 rounded-full bg-white shadow-sm border border-[#0B1320]/10 flex items-center justify-center mx-auto text-[#0B1320]">
                            <UploadCloud className="w-5 h-5" />
                          </div>
                          <div>
                            <span className="text-xs font-semibold text-[#0B1320] underline">
                              Upload Photos from Computer / File Explorer
                            </span>
                            <span className="text-xs text-[#0B1320]/60 block mt-0.5">
                              Supports JPG, PNG, WEBP up to 25MB each. Multiple files can be selected together.
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Uploaded Photos Grid */}
                    {photos.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                        {photos.map((item, idx) => (
                          <div
                            key={item.id}
                            className={`group relative rounded-xl border overflow-hidden bg-white shadow-sm transition ${
                              item.isCover ? 'ring-2 ring-amber-500 border-amber-500' : 'border-[#0B1320]/15'
                            }`}
                          >
                            <div className="relative aspect-[4/3] bg-slate-100">
                              <Image
                                src={item.url}
                                alt={item.filename || `Photo ${idx + 1}`}
                                fill
                                className="object-cover"
                              />

                              {item.isCover && (
                                <div className="absolute top-2 left-2 bg-amber-500 text-slate-950 font-bold font-mono text-[9px] uppercase px-2 py-0.5 rounded shadow">
                                  Cover Photo
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={() => handleRemovePhoto(item.id)}
                                className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/70 hover:bg-rose-600 text-white flex items-center justify-center transition shadow opacity-90 group-hover:opacity-100"
                                title="Remove photo"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>

                            <div className="p-2 space-y-1 bg-slate-50">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="truncate max-w-[90px] text-[#0B1320]/70 font-mono text-[10px]">
                                  {item.alt || item.filename}
                                </span>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleAnalyzePhoto(item.id, item.url)}
                                    disabled={analyzingPhotoId === item.id || (!aiStatus.loading && !aiStatus.vision)}
                                    className="inline-flex items-center gap-0.5 text-[#0B1325] hover:underline font-semibold text-[10px] disabled:opacity-40"
                                    title="Analyze image with Apex AI"
                                  >
                                    <Sparkles className="w-2.5 h-2.5" />
                                    <span>{analyzingPhotoId === item.id ? '...' : 'AI'}</span>
                                  </button>
                                  {!item.isCover && (
                                    <button
                                      type="button"
                                      onClick={() => handleSetCoverPhoto(item.id)}
                                      className="text-amber-700 hover:text-amber-900 font-medium text-[10px]"
                                    >
                                      Cover
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Architectural Description */}
                  <div className="pt-2 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70">
                        Architectural Overview & Description
                      </label>
                      <div className="flex items-center gap-2">
                        {aiCopyUndo && (
                          <button
                            type="button"
                            onClick={() => {
                              setType(aiCopyUndo.type)
                              setTagline(aiCopyUndo.tagline)
                              setDescription(aiCopyUndo.description)
                              setAiCopyUndo(null)
                              setAiNotice('Restored previous property copy.')
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-[#0B1325]/20 bg-white px-2.5 py-1 text-[11px] font-medium text-[#0B1325] hover:bg-slate-50"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Undo</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleAiDraftPropertyCopy}
                          disabled={aiGeneratingCopy || (!aiStatus.loading && !aiStatus.text)}
                          className={APEX_AI_BUTTON_CLASS}
                          style={APEX_AI_BUTTON_STYLE}
                        >
                          <ApexAiLogoIcon size={14} />
                          <span>
                            {aiGeneratingCopy ? 'Drafting Copy...' : 'Apex AI — Draft Tagline & Description'}
                          </span>
                        </button>
                      </div>
                    </div>
                    {aiNotice && (
                      <div className="rounded-lg border border-[#D8D0C5] bg-[#F5EFE6] px-3 py-2 text-[11px] text-[#0B1325]">
                        {aiNotice}
                      </div>
                    )}
                    <textarea
                      rows={4}
                      placeholder="Describe the architectural highlights, private amenities, and bespoke finishes..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* STEP 3: Property Documents */}
              {currentStep === 3 && (
                <div className="space-y-6">
                  <div className="border-b border-[#0B1320]/10 pb-4">
                    <h2 className="text-xl font-serif text-[#0B1320]">3. Property Documents</h2>
                    <p className="text-xs text-[#0B1320]/60 mt-0.5">
                      Upload the essential documents required for property ownership and marketing verification.
                      <span className="block text-[11px] text-[#0B1320]/50 font-mono mt-0.5">
                        Supported formats: PDF, JPG, JPEG, PNG
                      </span>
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

                  {/* 4 Category Document Cards Matching User Mockup */}
                  <div className="space-y-4">
                    {/* 01: Property Ownership Document (Required) */}
                    <div className="border border-[#0B1320]/15 rounded-2xl p-5 bg-white space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-[#0B1320]/50">01</span>
                        <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Required
                        </span>
                      </div>

                      <div>
                        <h4 className="text-sm font-semibold text-[#0B1320]">Property Ownership Document</h4>
                        <p className="text-xs text-[#0B1320]/60 mt-0.5">
                          Upload the official document proving property ownership (Title deed, land registry deed, or purchase certificate).
                        </p>
                      </div>

                      <div className="flex items-center gap-3 pt-1">
                        <span className="text-xs text-[#0B1320]/70 font-medium">Do you have this document now?</span>
                        <button
                          type="button"
                          onClick={() => setHasDoc1(true)}
                          className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                            hasDoc1 ? 'bg-[#0B1320] text-white shadow-xs' : 'bg-slate-100 text-[#0B1320]/70 hover:bg-slate-200'
                          }`}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setHasDoc1(false)}
                          className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                            !hasDoc1 ? 'bg-amber-800 text-white shadow-xs' : 'bg-slate-100 text-[#0B1320]/70 hover:bg-slate-200'
                          }`}
                        >
                          No (Upload Later)
                        </button>
                      </div>

                      {hasDoc1 ? (
                        doc1Url ? (
                          <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-emerald-800 flex items-center gap-1.5 truncate">
                                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span className="truncate">{doc1Filename || 'Property Ownership Document Uploaded'}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setDoc1Url('')
                                  setDoc1Filename('')
                                }}
                                className="text-rose-600 hover:text-rose-800 text-xs shrink-0 font-medium"
                              >
                                Replace
                              </button>
                            </div>
                            <a
                              href={doc1Url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-sky-700 hover:underline flex items-center gap-1 truncate"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span className="truncate">{doc1Url}</span>
                            </a>
                          </div>
                        ) : doc1Uploading ? (
                          <div className="py-6 text-center space-y-2 bg-slate-50 rounded-xl border border-dashed border-[#0B1320]/20">
                            <RefreshCw className="w-5 h-5 animate-spin text-sky-700 mx-auto" />
                            <p className="text-xs text-[#0B1320]/60">Uploading ownership document...</p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <input
                              type="file"
                              ref={doc1InputRef}
                              onChange={(e) => handleDocSelect(e, 1)}
                              accept="application/pdf,image/jpeg,image/png,image/webp"
                              className="hidden"
                            />
                            <div
                              onClick={() => doc1InputRef.current?.click()}
                              className="border-2 border-dashed border-[#0B1320]/20 hover:border-[#0B1320] rounded-xl p-6 text-center cursor-pointer transition bg-slate-50/50 hover:bg-slate-50 space-y-1.5"
                            >
                              <UploadCloud className="w-6 h-6 text-[#0B1320]/50 mx-auto" />
                              <div className="text-xs font-semibold text-[#0B1320]">Upload document</div>
                              <div className="text-[10px] text-[#0B1320]/50 font-mono">PDF, JPG, PNG</div>
                            </div>
                            <div className="text-center">
                              <button
                                type="button"
                                onClick={() => setShowManualDoc1(!showManualDoc1)}
                                className="text-[11px] text-sky-700 hover:underline font-medium"
                              >
                                {showManualDoc1 ? 'Hide URL input' : 'Or enter secure document URL'}
                              </button>
                            </div>
                            {showManualDoc1 && (
                              <input
                                type="text"
                                placeholder="https://..."
                                value={doc1Url}
                                onChange={(e) => {
                                  setDoc1Url(e.target.value)
                                  setDoc1Filename('External Ownership Document')
                                }}
                                className="w-full px-3 py-1.5 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                              />
                            )}
                          </div>
                        )
                      ) : (
                        <div className="p-3 rounded-lg bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                          <span>Ownership proof is mandatory before Apex Pacific Administration approves live publication.</span>
                        </div>
                      )}
                    </div>

                    {/* 02: Property Owner ID (Required) */}
                    <div className="border border-[#0B1320]/15 rounded-2xl p-5 bg-white space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-[#0B1320]/50">02</span>
                        <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Required
                        </span>
                      </div>

                      <div>
                        <h4 className="text-sm font-semibold text-[#0B1320]">Property Owner ID</h4>
                        <p className="text-xs text-[#0B1320]/60 mt-0.5">
                          Upload the owner's passport or national identity document.
                        </p>
                      </div>

                      <div className="flex items-center gap-3 pt-1">
                        <span className="text-xs text-[#0B1320]/70 font-medium">Do you have this document now?</span>
                        <button
                          type="button"
                          onClick={() => setHasDoc2(true)}
                          className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                            hasDoc2 ? 'bg-[#0B1320] text-white shadow-xs' : 'bg-slate-100 text-[#0B1320]/70 hover:bg-slate-200'
                          }`}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setHasDoc2(false)}
                          className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                            !hasDoc2 ? 'bg-amber-800 text-white shadow-xs' : 'bg-slate-100 text-[#0B1320]/70 hover:bg-slate-200'
                          }`}
                        >
                          No (Upload Later)
                        </button>
                      </div>

                      {hasDoc2 ? (
                        doc2Url ? (
                          <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-emerald-800 flex items-center gap-1.5 truncate">
                                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span className="truncate">{doc2Filename || 'Owner Identification Uploaded'}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setDoc2Url('')
                                  setDoc2Filename('')
                                }}
                                className="text-rose-600 hover:text-rose-800 text-xs shrink-0 font-medium"
                              >
                                Replace
                              </button>
                            </div>
                            <a
                              href={doc2Url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-sky-700 hover:underline flex items-center gap-1 truncate"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span className="truncate">{doc2Url}</span>
                            </a>
                          </div>
                        ) : doc2Uploading ? (
                          <div className="py-6 text-center space-y-2 bg-slate-50 rounded-xl border border-dashed border-[#0B1320]/20">
                            <RefreshCw className="w-5 h-5 animate-spin text-sky-700 mx-auto" />
                            <p className="text-xs text-[#0B1320]/60">Uploading owner ID document...</p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <input
                              type="file"
                              ref={doc2InputRef}
                              onChange={(e) => handleDocSelect(e, 2)}
                              accept="application/pdf,image/jpeg,image/png,image/webp"
                              className="hidden"
                            />
                            <div
                              onClick={() => doc2InputRef.current?.click()}
                              className="border-2 border-dashed border-[#0B1320]/20 hover:border-[#0B1320] rounded-xl p-6 text-center cursor-pointer transition bg-slate-50/50 hover:bg-slate-50 space-y-1.5"
                            >
                              <UploadCloud className="w-6 h-6 text-[#0B1320]/50 mx-auto" />
                              <div className="text-xs font-semibold text-[#0B1320]">Upload document</div>
                              <div className="text-[10px] text-[#0B1320]/50 font-mono">PDF, JPG, PNG</div>
                            </div>
                            <div className="text-center">
                              <button
                                type="button"
                                onClick={() => setShowManualDoc2(!showManualDoc2)}
                                className="text-[11px] text-sky-700 hover:underline font-medium"
                              >
                                {showManualDoc2 ? 'Hide URL input' : 'Or enter secure document URL'}
                              </button>
                            </div>
                            {showManualDoc2 && (
                              <input
                                type="text"
                                placeholder="https://..."
                                value={doc2Url}
                                onChange={(e) => {
                                  setDoc2Url(e.target.value)
                                  setDoc2Filename('External Owner ID Document')
                                }}
                                className="w-full px-3 py-1.5 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                              />
                            )}
                          </div>
                        )
                      ) : (
                        <div className="p-3 rounded-lg bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                          <span>Owner passport/ID verification is required to complete KYC before publishing.</span>
                        </div>
                      )}
                    </div>

                    {/* 03: Marketing Authorisation (Required) */}
                    <div className="border border-[#0B1320]/15 rounded-2xl p-5 bg-white space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-[#0B1320]/50">03</span>
                        <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Required
                        </span>
                      </div>

                      <div>
                        <h4 className="text-sm font-semibold text-[#0B1320]">Marketing Authorisation</h4>
                        <p className="text-xs text-[#0B1320]/60 mt-0.5">
                          Upload the signed agreement authorising property marketing.
                        </p>
                      </div>

                      <div className="flex items-center gap-3 pt-1">
                        <span className="text-xs text-[#0B1320]/70 font-medium">Do you have this document now?</span>
                        <button
                          type="button"
                          onClick={() => setHasDoc3(true)}
                          className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                            hasDoc3 ? 'bg-[#0B1320] text-white shadow-xs' : 'bg-slate-100 text-[#0B1320]/70 hover:bg-slate-200'
                          }`}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setHasDoc3(false)}
                          className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                            !hasDoc3 ? 'bg-amber-800 text-white shadow-xs' : 'bg-slate-100 text-[#0B1320]/70 hover:bg-slate-200'
                          }`}
                        >
                          No (Upload Later)
                        </button>
                      </div>

                      {hasDoc3 ? (
                        doc3Url ? (
                          <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-emerald-800 flex items-center gap-1.5 truncate">
                                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span className="truncate">{doc3Filename || 'Marketing Authorisation Uploaded'}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setDoc3Url('')
                                  setDoc3Filename('')
                                }}
                                className="text-rose-600 hover:text-rose-800 text-xs shrink-0 font-medium"
                              >
                                Replace
                              </button>
                            </div>
                            <a
                              href={doc3Url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-sky-700 hover:underline flex items-center gap-1 truncate"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span className="truncate">{doc3Url}</span>
                            </a>
                          </div>
                        ) : doc3Uploading ? (
                          <div className="py-6 text-center space-y-2 bg-slate-50 rounded-xl border border-dashed border-[#0B1320]/20">
                            <RefreshCw className="w-5 h-5 animate-spin text-sky-700 mx-auto" />
                            <p className="text-xs text-[#0B1320]/60">Uploading marketing agreement...</p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <input
                              type="file"
                              ref={doc3InputRef}
                              onChange={(e) => handleDocSelect(e, 3)}
                              accept="application/pdf,image/jpeg,image/png,image/webp"
                              className="hidden"
                            />
                            <div
                              onClick={() => doc3InputRef.current?.click()}
                              className="border-2 border-dashed border-[#0B1320]/20 hover:border-[#0B1320] rounded-xl p-6 text-center cursor-pointer transition bg-slate-50/50 hover:bg-slate-50 space-y-1.5"
                            >
                              <UploadCloud className="w-6 h-6 text-[#0B1320]/50 mx-auto" />
                              <div className="text-xs font-semibold text-[#0B1320]">Upload document</div>
                              <div className="text-[10px] text-[#0B1320]/50 font-mono">PDF, JPG, PNG</div>
                            </div>
                            <div className="text-center">
                              <button
                                type="button"
                                onClick={() => setShowManualDoc3(!showManualDoc3)}
                                className="text-[11px] text-sky-700 hover:underline font-medium"
                              >
                                {showManualDoc3 ? 'Hide URL input' : 'Or enter signed agreement URL'}
                              </button>
                            </div>
                            {showManualDoc3 && (
                              <input
                                type="text"
                                placeholder="https://..."
                                value={doc3Url}
                                onChange={(e) => {
                                  setDoc3Url(e.target.value)
                                  setDoc3Filename('External Marketing Agreement')
                                }}
                                className="w-full px-3 py-1.5 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                              />
                            )}
                          </div>
                        )
                      ) : (
                        <div className="p-3 rounded-lg bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                          <span>Owner marketing mandate agreement must be verified prior to approval.</span>
                        </div>
                      )}
                    </div>

                    {/* 04: Additional Representative Authorisation (Conditional) */}
                    <div className="border border-[#0B1320]/15 rounded-2xl p-5 bg-white space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-[#0B1320]/50">04</span>
                        <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          Conditional
                        </span>
                      </div>

                      <div>
                        <h4 className="text-sm font-semibold text-[#0B1320]">Additional Representative Authorisation</h4>
                        <p className="text-xs text-[#0B1320]/60 mt-0.5">
                          POA or other representative authorisation, if applicable.
                        </p>
                      </div>

                      <div className="flex items-center gap-3 pt-1">
                        <span className="text-xs text-[#0B1320]/70 font-medium">Does this deal involve a Power of Attorney / Representative?</span>
                        <button
                          type="button"
                          onClick={() => setHasDoc4(true)}
                          className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                            hasDoc4 ? 'bg-[#0B1320] text-white shadow-xs' : 'bg-slate-100 text-[#0B1320]/70 hover:bg-slate-200'
                          }`}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setHasDoc4(false)}
                          className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                            !hasDoc4 ? 'bg-slate-200 text-[#0B1320] font-bold shadow-xs' : 'bg-slate-100 text-[#0B1320]/70 hover:bg-slate-200'
                          }`}
                        >
                          No (Not Applicable)
                        </button>
                      </div>

                      {hasDoc4 && (
                        doc4Url ? (
                          <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-emerald-800 flex items-center gap-1.5 truncate">
                                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span className="truncate">{doc4Filename || 'Representative POA Document Uploaded'}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setDoc4Url('')
                                  setDoc4Filename('')
                                }}
                                className="text-rose-600 hover:text-rose-800 text-xs shrink-0 font-medium"
                              >
                                Replace
                              </button>
                            </div>
                            <a
                              href={doc4Url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-sky-700 hover:underline flex items-center gap-1 truncate"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span className="truncate">{doc4Url}</span>
                            </a>
                          </div>
                        ) : doc4Uploading ? (
                          <div className="py-6 text-center space-y-2 bg-slate-50 rounded-xl border border-dashed border-[#0B1320]/20">
                            <RefreshCw className="w-5 h-5 animate-spin text-sky-700 mx-auto" />
                            <p className="text-xs text-[#0B1320]/60">Uploading POA document...</p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <input
                              type="file"
                              ref={doc4InputRef}
                              onChange={(e) => handleDocSelect(e, 4)}
                              accept="application/pdf,image/jpeg,image/png,image/webp"
                              className="hidden"
                            />
                            <div
                              onClick={() => doc4InputRef.current?.click()}
                              className="border-2 border-dashed border-[#0B1320]/20 hover:border-[#0B1320] rounded-xl p-6 text-center cursor-pointer transition bg-slate-50/50 hover:bg-slate-50 space-y-1.5"
                            >
                              <UploadCloud className="w-6 h-6 text-[#0B1320]/50 mx-auto" />
                              <div className="text-xs font-semibold text-[#0B1320]">Upload document</div>
                              <div className="text-[10px] text-[#0B1320]/50 font-mono">PDF, JPG, PNG</div>
                            </div>
                            <div className="text-center">
                              <button
                                type="button"
                                onClick={() => setShowManualDoc4(!showManualDoc4)}
                                className="text-[11px] text-sky-700 hover:underline font-medium"
                              >
                                {showManualDoc4 ? 'Hide URL input' : 'Or enter signed POA document URL'}
                              </button>
                            </div>
                            {showManualDoc4 && (
                              <input
                                type="text"
                                placeholder="https://..."
                                value={doc4Url}
                                onChange={(e) => {
                                  setDoc4Url(e.target.value)
                                  setDoc4Filename('External POA Document')
                                }}
                                className="w-full px-3 py-1.5 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                              />
                            )}
                          </div>
                        )
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4: Financial Calculator */}
              {currentStep === 4 && (
                <div className="space-y-6">
                  <div className="border-b border-[#0B1320]/10 pb-4">
                    <h2 className="text-xl font-serif text-[#0B1320]">4. Financial Details & Owner Net Price</h2>
                    <p className="text-xs text-[#0B1320]/50 mt-0.5">
                      Enter the owner&apos;s expected net price and currency. After document verification, Apex Administration will set both the Agent Commission and Company Commission.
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
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none bg-white text-[#0B1320] font-mono font-semibold"
                      >
                        <option value="AED">AED (UAE Dirham)</option>
                        <option value="USD">USD (US Dollar)</option>
                        <option value="EUR">EUR (Euro)</option>
                        <option value="INR">INR (Indian Rupee)</option>
                        <option value="GBP">GBP (British Pound)</option>
                        <option value="GEL">GEL (Georgian Lari)</option>
                        <option value="SAR">SAR (Saudi Riyal)</option>
                        <option value="QAR">QAR (Qatari Riyal)</option>
                        <option value="SGD">SGD (Singapore Dollar)</option>
                        <option value="CHF">CHF (Swiss Franc)</option>
                        <option value="AUD">AUD (Australian Dollar)</option>
                        <option value="CAD">CAD (Canadian Dollar)</option>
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
                        placeholder="e.g. 10000000"
                        value={ownerExpectedPrice}
                        onChange={(e) => setOwnerExpectedPrice(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none font-mono"
                      />
                      <p className="text-[11px] text-[#0B1320]/50 mt-1">What the seller receives in hand.</p>
                    </div>

                    <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200/80 flex flex-col justify-center">
                      <span className="block text-xs font-semibold uppercase tracking-wider text-amber-900 mb-1">
                        Commission Structure
                      </span>
                      <p className="text-[11px] text-amber-800/90 leading-relaxed">
                        Both <strong>Agent Commission</strong> and <strong>Company Commission</strong> are set by Apex Administration after document verification.
                      </p>
                    </div>
                  </div>

                  {/* LIVE CALCULATION BREAKDOWN PANEL */}
                  {calculatedFinancials ? (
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
                          <span className="text-[#0B1320]/50 block font-sans text-[11px]">Agent Commission:</span>
                          <span className="text-xs font-semibold text-amber-800">
                            Set by Admin upon verification
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-3 bg-white rounded-lg border border-[#0B1320]/10">
                          <span className="text-[#0B1320]/50 block font-sans text-[11px]">Company (Apex) Commission:</span>
                          <span className="text-xs font-semibold text-amber-800">
                            Set by Admin upon verification
                          </span>
                        </div>

                        <div className="p-3 bg-sky-50 rounded-lg border border-sky-200">
                          <span className="text-sky-800 block font-sans text-[11px] font-semibold">Final Public Asking Price:</span>
                          <span className="text-sm font-bold text-sky-950">
                            Calculated upon Admin verification
                          </span>
                          <div className="text-[10px] text-sky-700 font-sans mt-0.5">
                            Owner Net Base: {askingCurrency} {calculatedFinancials.ownerNetPrice.toLocaleString()}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-[#0B1320]/60 font-sans pt-1">
                        <Info className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                        After Admin verifies your documents and sets Agent &amp; Company commissions, the final public listing price is calculated automatically as Owner Net / (1 - (Agent% + Company%)).
                      </div>
                    </div>
                  ) : (
                    <div className="p-6 bg-slate-50 border border-dashed border-[#0B1320]/15 rounded-2xl text-center space-y-2">
                      <Calculator className="w-8 h-8 text-[#0B1320]/30 mx-auto" />
                      <p className="text-xs font-medium text-[#0B1320]/70">
                        Live Payout & Settlement Calculation
                      </p>
                      <p className="text-[11px] text-[#0B1320]/50 max-w-sm mx-auto">
                        Enter the owner's net expected price above to calculate your exact broker cut and the transparent public asking price.
                      </p>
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
      </div>
    </AgentLayoutShell>
  )
}
