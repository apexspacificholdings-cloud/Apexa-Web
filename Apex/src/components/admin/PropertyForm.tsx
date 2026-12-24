'use client'

import React, { useState, useRef, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Film,
  Image as ImageIcon,
  Globe,
  DollarSign,
  Briefcase,
  Flame,
  Orbit,
  UploadCloud,
  Loader2,
  Sparkles,
  Home,
  Check,
  MapPin,
  ExternalLink,
  FolderOpen,
  Monitor,
  Smartphone,
  Calculator,
  RotateCcw,
} from 'lucide-react'
import MediaField from './MediaField'
import MediaLibraryModal from './MediaLibraryModal'
import { SUPPORTED_CURRENCY_CODES } from '@/config/currencies'
import { useAdminToast } from './AdminToast'
import { extractPriceAndCurrency } from '@/lib/priceParser'
import { useAiStatus } from '@/hooks/useAiStatus'
import { ApexAiLogoIcon, APEX_AI_BUTTON_CLASS, APEX_AI_BUTTON_STYLE } from '@/components/ai/ApexAiButton'

interface CountryOption {
  id: string
  name: string
  displayName: string
  slug?: string
}

interface ServiceOption {
  id: string
  name: string
  slug: string
}

interface GalleryImageItem {
  id?: string
  url: string
  alt: string
  description: string
  order?: number
}

interface PropertyFormProps {
  initialProperty?: any
  countries: CountryOption[]
  services: ServiceOption[]
}

const DEFAULT_FEATURE_PLACEHOLDERS = [
  'Private internal biophilic courtyard garden',
  'Double-height timber and bronze living gallery',
  '6 ensuite master bedrooms with private green verandas',
  'Subterranean climate-controlled wine vault',
  'Multi-vehicle secured gallery with EV fast charging',
  'Private wellness pavilion & lap pool',
]

const DEFAULT_GALLERY_SLOTS: GalleryImageItem[] = [
  { url: '', alt: 'Master Living Salon', description: 'Double-height living space with panoramic vistas', order: 0 },
  { url: '', alt: 'Bespoke Primary Sanctuary', description: 'Master suite with private veranda and marble bath', order: 1 },
  { url: '', alt: 'Culinary Atelier & Dining', description: 'Chef kitchen with bookmatched travertine and oak', order: 2 },
  { url: '', alt: 'Private Courtyard & Pool', description: 'Sun-drenched outdoor lap pool and landscaped terrace', order: 3 },
  { url: '', alt: 'Architectural Wellness Suite', description: 'Private spa, sauna, and wellness pavilion', order: 4 },
]

const DEFAULT_GALLERY_DESCRIPTION_SET = new Set(
  DEFAULT_GALLERY_SLOTS.map((s) => s.description.trim())
)

function isSlotNeedsAiDescription(slot: GalleryImageItem): boolean {
  const d = slot.description.trim()
  return !d || DEFAULT_GALLERY_DESCRIPTION_SET.has(d)
}

function hydrateGallerySlots(images?: any[]): GalleryImageItem[] {
  if (!Array.isArray(images) || images.length === 0) {
    return DEFAULT_GALLERY_SLOTS.map((slot) => ({ ...slot }))
  }

  const maxOrder = images.reduce((max, img, idx) => {
    const pos = typeof img?.order === 'number' && Number.isInteger(img.order) && img.order >= 0 ? img.order : idx
    return Math.max(max, pos)
  }, -1)

  const slotCount = Math.max(5, maxOrder + 1, images.length)
  const slots: Array<GalleryImageItem | null> = Array(slotCount).fill(null)
  const overflow: any[] = []

  // Preserve sparse order positions so cleared/missing gallery slots stay in-place
  for (const img of images) {
    const pos = img?.order
    if (typeof pos === 'number' && Number.isInteger(pos) && pos >= 0 && pos < slotCount && !slots[pos]) {
      slots[pos] = {
        id: img.id,
        url: img.url || '',
        alt: img.alt || img.description || `Space 0${pos + 1}`,
        description: img.description || '',
        order: pos,
      }
    } else {
      overflow.push(img)
    }
  }

  let cursor = 0
  for (const img of overflow) {
    while (cursor < slotCount && slots[cursor]) cursor++
    if (cursor < slotCount) {
      slots[cursor] = {
        id: img.id,
        url: img.url || '',
        alt: img.alt || img.description || `Space 0${cursor + 1}`,
        description: img.description || '',
        order: cursor,
      }
    }
  }

  return slots.map((slot, idx) => {
    if (slot) return slot
    const fallback = DEFAULT_GALLERY_SLOTS[idx]
    return {
      url: '',
      alt: fallback?.alt || `Architectural Feature 0${idx + 1}`,
      description: fallback?.description || '',
      order: idx,
    }
  })
}

export default function PropertyForm({
  initialProperty,
  countries,
  services,
}: PropertyFormProps) {
  const router = useRouter()
  const isEditing = Boolean(initialProperty?.id)

  // 1. Basic Information
  const [name, setName] = useState(initialProperty?.name || '')
  const [slug, setSlug] = useState(initialProperty?.slug || '')
  const [type, setType] = useState(initialProperty?.type || '')
  const [tagline, setTagline] = useState(initialProperty?.tagline || '')
  const [description, setDescription] = useState(initialProperty?.description || '')
  const [metaTitle, setMetaTitle] = useState(initialProperty?.metaTitle || '')
  const [metaDescription, setMetaDescription] = useState(initialProperty?.metaDescription || '')
  const [countryId, setCountryId] = useState(initialProperty?.countryId || (countries[0]?.id || ''))
  const selectedCountryObj = countries.find((c) => c.id === countryId)
  const selectedCountrySlug = selectedCountryObj?.slug || selectedCountryObj?.name || 'general'
  const effectiveProjectSlug = (slug || name || 'new-project').trim()

  // 6 Key Features / Highlights
  const [highlights, setHighlights] = useState<string[]>(() => {
    const existing: string[] = initialProperty?.highlights || []
    const padded = [...existing]
    while (padded.length < 6) {
      padded.push('')
    }
    return padded.slice(0, 6)
  })

  // Selected Service Categories
  const initialServiceIds =
    initialProperty?.services?.map((s: any) => s.serviceId || s.service?.id) || []
  const [selectedServices, setSelectedServices] = useState<string[]>(initialServiceIds)

  // 2. Pricing & Specifications
  const isAgentListing = Boolean(initialProperty?.agentId)
  const [ownerExpectedPrice, setOwnerExpectedPrice] = useState<string>(
    initialProperty?.ownerExpectedPrice ? String(initialProperty.ownerExpectedPrice) : ''
  )
  const [agentCommissionPct, setAgentCommissionPct] = useState<string>(
    initialProperty?.agentCommissionPct !== null && initialProperty?.agentCommissionPct !== undefined
      ? String(initialProperty.agentCommissionPct)
      : ''
  )
  const [apexCommissionPct, setApexCommissionPct] = useState<string>(
    initialProperty?.apexCommissionPct !== null && initialProperty?.apexCommissionPct !== undefined
      ? String(initialProperty.apexCommissionPct)
      : ''
  )

  const agentFinancialBreakdown = useMemo(() => {
    const net = parseFloat(ownerExpectedPrice)
    const agentCut = parseFloat(agentCommissionPct) || 0
    const apexCut = parseFloat(apexCommissionPct) || 0

    if (!net || isNaN(net) || net <= 0) return null

    const totalPct = agentCut + apexCut
    if (totalPct >= 100) return null

    const factor = 1 - totalPct / 100
    const publicPrice = Math.round((net / factor) * 100) / 100
    const agentPayout = Math.round(publicPrice * (agentCut / 100) * 100) / 100
    const apexPayout = Math.round(publicPrice * (apexCut / 100) * 100) / 100

    return {
      net,
      agentCut,
      apexCut,
      agentPayout,
      apexPayout,
      publicPrice,
    }
  }, [ownerExpectedPrice, agentCommissionPct, apexCommissionPct])

  function applyCalculatedPrice() {
    if (!agentFinancialBreakdown) return
    setAskingPriceNumeric(String(agentFinancialBreakdown.publicPrice))
    setCustomPrice(`${askingCurrency} ${agentFinancialBreakdown.publicPrice.toLocaleString()}`)
    setIsPOA(false)
  }

  const [isPOA, setIsPOA] = useState<boolean>(Boolean(initialProperty?.isPOA))
  const [askingPriceNumeric, setAskingPriceNumeric] = useState<string>(() => {
    if (initialProperty?.askingPriceNumeric) return String(initialProperty.askingPriceNumeric)
    if (initialProperty?.price && !initialProperty?.isPOA) {
      const parsed = extractPriceAndCurrency(initialProperty.price, initialProperty?.askingCurrency || 'AED')
      if (parsed) return String(parsed.amount)
    }
    return ''
  })
  const [askingCurrency, setAskingCurrency] = useState<string>(() => {
    if (initialProperty?.askingCurrency) return initialProperty.askingCurrency
    if (initialProperty?.price && !initialProperty?.isPOA) {
      const parsed = extractPriceAndCurrency(initialProperty.price, 'AED')
      if (parsed) return parsed.currency
    }
    return 'AED'
  })
  const [customPrice, setCustomPrice] = useState<string>(initialProperty?.price || '')
  const [beds, setBeds] = useState(
    initialProperty?.beds ||
    (initialProperty?.bedroomsCount ? `${initialProperty.bedroomsCount} Beds` : '')
  )
  const [baths, setBaths] = useState(
    initialProperty?.baths ||
    (initialProperty?.bathroomsCount ? `${initialProperty.bathroomsCount} Baths` : '')
  )
  const [area, setArea] = useState(
    initialProperty?.area ||
    (initialProperty?.areaNumeric
      ? `${Number(initialProperty.areaNumeric).toLocaleString()} ${initialProperty.areaUnit || 'sq ft'}`
      : '')
  )

  // Location & Map
  const [locationLine, setLocationLine] = useState(initialProperty?.locationLine || '')
  const [cityName, setCityName] = useState(initialProperty?.cityName || '')
  const [latitude, setLatitude] = useState<string>(
    initialProperty?.latitude !== null && initialProperty?.latitude !== undefined
      ? String(initialProperty.latitude)
      : ''
  )
  const [longitude, setLongitude] = useState<string>(
    initialProperty?.longitude !== null && initialProperty?.longitude !== undefined
      ? String(initialProperty.longitude)
      : ''
  )
  const [mapUrl, setMapUrl] = useState<string>(initialProperty?.mapUrl || '')
  const [verifyingMap, setVerifyingMap] = useState<boolean>(false)
  const [mapVerified, setMapVerified] = useState<boolean | null>(initialProperty?.mapUrl ? true : null)
  const [mapDetails, setMapDetails] = useState<{ placeName?: string | null; lat?: number | null; lng?: number | null } | null>(null)
  const [mapError, setMapError] = useState<string | null>(null)

  const handleVerifyMap = async (urlToVerify: string) => {
    const trimmed = urlToVerify.trim()
    if (!trimmed) {
      setMapVerified(null)
      setMapDetails(null)
      setMapError(null)
      return
    }

    try {
      setVerifyingMap(true)
      setMapError(null)
      const res = await fetch('/api/admin/maps/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ url: trimmed }),
      })
      const data = await res.json()
      if (res.ok && data.valid) {
        setMapVerified(true)
        setMapDetails({
          placeName: data.placeName,
          lat: data.latitude,
          lng: data.longitude,
        })
        if (data.latitude !== null && data.latitude !== undefined) {
          setLatitude(data.latitude.toString())
        }
        if (data.longitude !== null && data.longitude !== undefined) {
          setLongitude(data.longitude.toString())
        }
        if (data.url && data.url !== trimmed) {
          setMapUrl(data.url)
        }
      } else {
        setMapVerified(false)
        setMapDetails(null)
        setMapError(data.error || 'Invalid Google Maps location link. Please paste a valid link.')
      }
    } catch (err: any) {
      setMapVerified(false)
      setMapDetails(null)
      setMapError(err?.message || 'Could not verify map URL.')
    } finally {
      setVerifyingMap(false)
    }
  }

  // 3. Media Assets
  const [mainImage, setMainImage] = useState(initialProperty?.mainImage || '')
  const [mainVideoUrl, setMainVideoUrl] = useState(initialProperty?.mainVideoUrl || '')
  const [mainVideoMobileUrl, setMainVideoMobileUrl] = useState(initialProperty?.mainVideoMobileUrl || '')

  // Multiple Gallery Images with Individual Descriptions (At least 5 slots)
  const [galleryImages, setGalleryImages] = useState<GalleryImageItem[]>(() =>
    hydrateGallerySlots(initialProperty?.images)
  )

  // 4. Curation Flags
  const [isFeaturedLaunch, setIsFeaturedLaunch] = useState<boolean>(
    Boolean(initialProperty?.isFeaturedLaunch)
  )
  const [launchOrder, setLaunchOrder] = useState<string>(
    initialProperty?.launchOrder ? String(initialProperty.launchOrder) : '1'
  )
  const [isSpaceInRound, setIsSpaceInRound] = useState<boolean>(
    Boolean(initialProperty?.isSpaceInRound)
  )
  const [spaceRoundImage, setSpaceRoundImage] = useState(
    initialProperty?.spaceRoundImage || ''
  )
  const [cardLabel, setCardLabel] = useState(
    initialProperty?.cardLabel && initialProperty.cardLabel.trim().toUpperCase() !== 'BATH'
      ? initialProperty.cardLabel
      : ''
  )

  // Status & Submission
  const adminToast = useAdminToast()
  const [saving, setSaving] = useState(false)
  const [toastState, setToastState] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const setToast = (t: { type: 'success' | 'error'; message: string } | null) => {
    setToastState(t)
    if (t) {
      if (t.type === 'success') adminToast.success(t.message)
      else adminToast.error(t.message)
    }
  }
  const toast = toastState
  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null)
  const [librarySlotIdx, setLibrarySlotIdx] = useState<number | null>(null)
  const [gallerySlotFeedback, setGallerySlotFeedback] = useState<
    Record<number, { type: 'success' | 'error'; message: string }>
  >({})
  const aiStatus = useAiStatus()
  const [analyzingSlot, setAnalyzingSlot] = useState<number | null>(null)
  const [analyzingAllSlots, setAnalyzingAllSlots] = useState(false)
  const [slotUndoMap, setSlotUndoMap] = useState<
    Record<number, { alt: string; description: string }>
  >({})
  const [generatingCopy, setGeneratingCopy] = useState<'copy' | 'highlights' | null>(null)
  const [pendingOverwriteConfirm, setPendingOverwriteConfirm] = useState<'copy' | 'highlights' | null>(null)
  const [copyUndoSnapshot, setCopyUndoSnapshot] = useState<{
    type: string
    tagline: string
    description: string
    metaTitle: string
    metaDescription: string
  } | null>(null)
  const [highlightsUndoSnapshot, setHighlightsUndoSnapshot] = useState<string[] | null>(null)
  const [aiCopyFeedback, setAiCopyFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  // Auto-generate slug from name if creating
  const handleNameChange = (val: string) => {
    setName(val)
    if (!isEditing) {
      setSlug(
        val
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)+/g, '')
      )
    }
  }

  const toggleService = (id: string) => {
    if (selectedServices.includes(id)) {
      setSelectedServices(selectedServices.filter((s) => s !== id))
    } else {
      setSelectedServices([...selectedServices, id])
    }
  }

  // Gallery slot handlers
  const handleSlotChange = (index: number, field: keyof GalleryImageItem, val: string) => {
    const updated = [...galleryImages]
    updated[index] = { ...updated[index], [field]: val }
    setGalleryImages(updated)
  }

  const analyzeGallerySlot = async (index: number): Promise<boolean> => {
    const slot = galleryImages[index]
    const imageUrl = slot?.url?.trim()
    if (!imageUrl) {
      setGallerySlotFeedback((prev) => ({
        ...prev,
        [index]: { type: 'error', message: 'Upload or select an image first.' },
      }))
      return false
    }

    setAnalyzingSlot(index)
    setGallerySlotFeedback((prev) => {
      const next = { ...prev }
      delete next[index]
      return next
    })

    const selectedCountry = countries.find((c) => c.id === countryId)

    try {
      const res = await fetch('/api/ai/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          imageUrl,
          context: {
            name: name.trim() || null,
            cityName: cityName.trim() || null,
            countryName: selectedCountry?.displayName || selectedCountry?.name || null,
            type: type.trim() || null,
          },
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        const retryMsg = data?.retryAfter ? ` (retry in ${data.retryAfter}s)` : ''
        setGallerySlotFeedback((prev) => ({
          ...prev,
          [index]: {
            type: 'error',
            message: `${data?.error || 'AI analysis failed.'}${retryMsg}`,
          },
        }))
        return false
      }

      setSlotUndoMap((prev) => ({
        ...prev,
        [index]: { alt: slot.alt, description: slot.description },
      }))

      setGalleryImages((prev) => {
        const next = [...prev]
        if (!next[index]) return prev
        next[index] = {
          ...next[index],
          alt: data.alt || next[index].alt,
          description: data.description || next[index].description,
        }
        return next
      })

      setGallerySlotFeedback((prev) => ({
        ...prev,
        [index]: {
          type: 'success',
          message: 'Apex AI filled title & description (review before saving).',
        },
      }))
      return true
    } catch {
      setGallerySlotFeedback((prev) => ({
        ...prev,
        [index]: { type: 'error', message: 'Network error calling Apex AI.' },
      }))
      return false
    } finally {
      setAnalyzingSlot(null)
    }
  }

  const handleUndoSlotAi = (index: number) => {
    const prevValues = slotUndoMap[index]
    if (!prevValues) return
    setGalleryImages((prev) => {
      const next = [...prev]
      if (!next[index]) return prev
      next[index] = {
        ...next[index],
        alt: prevValues.alt,
        description: prevValues.description,
      }
      return next
    })
    setSlotUndoMap((prev) => {
      const next = { ...prev }
      delete next[index]
      return next
    })
    setGallerySlotFeedback((prev) => {
      const next = { ...prev }
      delete next[index]
      return next
    })
  }

  const analyzeEmptyGallerySlots = async () => {
    const targetIndices = galleryImages
      .map((slot, idx) => ({ slot, idx }))
      .filter(({ slot }) => Boolean(slot.url.trim()) && isSlotNeedsAiDescription(slot))
      .map(({ idx }) => idx)

    if (targetIndices.length === 0) {
      setToast({
        type: 'error',
        message: 'No uploaded gallery slots with empty descriptions found.',
      })
      return
    }

    setAnalyzingAllSlots(true)
    let completed = 0
    try {
      for (const idx of targetIndices) {
        const ok = await analyzeGallerySlot(idx)
        if (!ok) break
        completed++
      }
      if (completed > 0) {
        setToast({
          type: 'success',
          message: `Apex AI analyzed ${completed} gallery ${completed === 1 ? 'slot' : 'slots'}. Review before saving.`,
        })
      }
    } finally {
      setAnalyzingAllSlots(false)
    }
  }

  const runGeneratePropertyCopy = async (
    mode: 'copy' | 'highlights',
    confirmedOverwrite = false
  ) => {
    if (!name.trim()) {
      setAiCopyFeedback({
        type: 'error',
        message: 'Enter a Project Name first so Apex AI can research and draft copy.',
      })
      return
    }

    const hasExisting =
      mode === 'copy'
        ? Boolean(
            tagline.trim() ||
              description.trim() ||
              metaTitle.trim() ||
              metaDescription.trim()
          )
        : highlights.some((h) => h.trim().length > 0)

    if (hasExisting && !confirmedOverwrite) {
      setPendingOverwriteConfirm(mode)
      setAiCopyFeedback(null)
      return
    }

    setPendingOverwriteConfirm(null)
    setGeneratingCopy(mode)
    setAiCopyFeedback(null)

    const selectedCountry = countries.find((c) => c.id === countryId)
    const fields =
      mode === 'copy'
        ? ['type', 'tagline', 'description', 'meta']
        : ['highlights']

    try {
      const res = await fetch('/api/ai/generate-copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          entity: 'property',
          fields,
          context: {
            name: name.trim(),
            type: type.trim() || null,
            countryName: selectedCountry?.displayName || selectedCountry?.name || null,
            cityName: cityName.trim() || null,
            locationLine: locationLine.trim() || null,
            beds: beds.trim() || null,
            baths: baths.trim() || null,
            area: area.trim() || null,
            highlights: highlights.map((h) => h.trim()).filter(Boolean),
          },
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        const retryMsg = data?.retryAfter ? ` (retry in ${data.retryAfter}s)` : ''
        setAiCopyFeedback({
          type: 'error',
          message: `${data?.error || 'AI generation failed.'}${retryMsg}`,
        })
        return
      }

      if (mode === 'copy') {
        setCopyUndoSnapshot({
          type,
          tagline,
          description,
          metaTitle,
          metaDescription,
        })
        if (typeof data.type === 'string') setType(data.type)
        if (typeof data.tagline === 'string') setTagline(data.tagline)
        if (typeof data.description === 'string') setDescription(data.description)
        if (typeof data.metaTitle === 'string') setMetaTitle(data.metaTitle)
        if (typeof data.metaDescription === 'string') setMetaDescription(data.metaDescription)
        setAiCopyFeedback({
          type: 'success',
          message: 'Apex AI drafted Property Type, Tagline, Description, and SEO Meta fields (review before saving).',
        })
      } else {
        setHighlightsUndoSnapshot([...highlights])
        if (Array.isArray(data.highlights) && data.highlights.length === 6) {
          setHighlights(data.highlights)
        }
        setAiCopyFeedback({
          type: 'success',
          message: 'Apex AI filled all 6 Architectural Highlights (review before saving).',
        })
      }
    } catch {
      setAiCopyFeedback({
        type: 'error',
        message: 'Network error calling Apex AI.',
      })
    } finally {
      setGeneratingCopy(null)
    }
  }

  const handleUndoCopyAi = () => {
    if (!copyUndoSnapshot) return
    setType(copyUndoSnapshot.type)
    setTagline(copyUndoSnapshot.tagline)
    setDescription(copyUndoSnapshot.description)
    setMetaTitle(copyUndoSnapshot.metaTitle)
    setMetaDescription(copyUndoSnapshot.metaDescription)
    setCopyUndoSnapshot(null)
    setAiCopyFeedback(null)
  }

  const handleUndoHighlightsAi = () => {
    if (!highlightsUndoSnapshot) return
    setHighlights(highlightsUndoSnapshot)
    setHighlightsUndoSnapshot(null)
    setAiCopyFeedback(null)
  }

  const handleAddMoreSlots = () => {
    setGalleryImages([
      ...galleryImages,
      {
        url: '',
        alt: `Architectural Space 0${galleryImages.length + 1}`,
        description: '',
        order: galleryImages.length,
      },
    ])
  }

  const handleRemoveSlot = async (index: number) => {
    const item = galleryImages[index]
    if (isEditing && item?.id && initialProperty?.id) {
      try {
        await fetch(`/api/admin/properties/${initialProperty.id}/images?imageId=${item.id}`, {
          method: 'DELETE',
        })
      } catch (err) {
        console.error('Error deleting image from server:', err)
      }
    }
    const updated = galleryImages.filter((_, idx) => idx !== index)
    // If fewer than 5 left, pad with blank slot so at least 5 slots stay visible
    while (updated.length < 5) {
      updated.push({
        url: '',
        alt: `Architectural Space 0${updated.length + 1}`,
        description: '',
        order: updated.length,
      })
    }
    setGalleryImages(updated)
  }

  // Direct Explorer Upload for Gallery Slot (Immune to CORS)
  const handleGalleryFileUpload = async (index: number, file: File) => {
    try {
      setUploadingSlot(index)
      setToast(null)
      setGallerySlotFeedback((prev) => {
        const next = { ...prev }
        delete next[index]
        return next
      })

      if (file.size === 0) {
        throw new Error('Selected image cannot be empty (0 bytes).')
      }
      if (file.size > 20 * 1024 * 1024) {
        throw new Error('Gallery image exceeds 20MB limit.')
      }

      const presignRes = await fetch('/api/admin/media/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type || 'image/jpeg',
          fileSize: file.size,
          folder: 'properties',
          countrySlug: selectedCountrySlug,
          projectSlug: effectiveProjectSlug,
          mediaRole: 'GALLERY',
        }),
      })

      const presignData = await presignRes.json()
      if (!presignRes.ok || !presignData.uploadUrl) {
        throw new Error(presignData.error || 'Failed to authorize media upload.')
      }

      const { uploadUrl, publicUrl } = presignData

      const xhr = new XMLHttpRequest()
      await new Promise<void>((resolve, reject) => {
        xhr.open('PUT', uploadUrl)
        xhr.setRequestHeader('Content-Type', file.type || 'image/jpeg')
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve()
          } else {
            let errMsg = `Upload failed with status ${xhr.status}`
            try {
              const errJson = JSON.parse(xhr.responseText)
              if (errJson?.error) errMsg = errJson.error
            } catch {}
            reject(new Error(errMsg))
          }
        }
        xhr.onerror = () => reject(new Error('Network error during file upload.'))
        xhr.send(file)
      })

      let finalUrl = publicUrl
      try {
        const res = JSON.parse(xhr.responseText)
        if (res && res.publicUrl) finalUrl = res.publicUrl
      } catch {}

      setGalleryImages((prev) => {
        const updated = [...prev]
        updated[index] = {
          ...updated[index],
          url: finalUrl,
          alt: updated[index].alt || file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]/g, ' '),
        }
        return updated
      })

      setGallerySlotFeedback((prev) => ({
        ...prev,
        [index]: { type: 'success', message: 'Image uploaded successfully!' },
      }))
      setToast({ type: 'success', message: `Space 0${index + 1} image uploaded successfully!` })
    } catch (err: any) {
      console.error('Gallery image upload failed:', err)
      const errorMsg = err.message || 'Image upload failed. Please try again.'
      setGallerySlotFeedback((prev) => ({
        ...prev,
        [index]: { type: 'error', message: errorMsg },
      }))
      setToast({ type: 'error', message: errorMsg })
    } finally {
      setUploadingSlot(null)
    }
  }

  const handleSubmit = async (publishImmediately: boolean) => {
    if (!name.trim()) {
      setToast({ type: 'error', message: 'Project Name is required.' })
      return
    }

    if (!countryId) {
      setToast({ type: 'error', message: 'Please select a Country Destination.' })
      return
    }

    const parsedNumericInput = askingPriceNumeric.trim() ? parseFloat(askingPriceNumeric) : null
    const hasValidPrice =
      isPOA ||
      (parsedNumericInput !== null && parsedNumericInput > 0) ||
      (isEditing && Boolean(customPrice.trim()))

    if (!hasValidPrice) {
      setToast({
        type: 'error',
        message: 'Please provide an Asking Price or enable Price on Application (POA).',
      })
      return
    }

    try {
      setSaving(true)
      setToast(null)

      // Filter gallery images that have actual URLs while preserving each slot's sparse order
      const validGalleryImages = galleryImages
        .map((img, slotIdx) => ({ img, slotIdx }))
        .filter(({ img }) => Boolean(img.url && img.url.trim()))
        .map(({ img, slotIdx }) => ({
          url: img.url.trim(),
          alt: img.alt?.trim() || img.description?.trim() || `Space 0${slotIdx + 1}`,
          description: img.description?.trim() || '',
          order: slotIdx,
        }))

      // Cleaned 6 highlights
      const cleanedHighlights = highlights.map((h) => h.trim()).filter(Boolean)

      const payload = {
        name: name.trim(),
        slug: slug.trim() || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, ''),
        countryId,
        type: type.trim() || 'Luxury Villa',
        tagline: tagline.trim() || null,
        description: description.trim() || null,
        metaTitle: metaTitle.trim() || null,
        metaDescription: metaDescription.trim() || null,
        highlights: cleanedHighlights,
        beds: beds.trim() || null,
        baths: baths.trim() || null,
        area: area.trim() || null,
        locationLine: locationLine.trim() || null,
        cityName: cityName.trim() || null,
        latitude: latitude !== '' ? parseFloat(latitude) : null,
        longitude: longitude !== '' ? parseFloat(longitude) : null,
        mapUrl: mapUrl.trim() || null,
        mainImage: mainImage.trim() || null,
        mainVideoUrl: mainVideoUrl.trim() || null,
        mainVideoMobileUrl: mainVideoMobileUrl.trim() || null,
        images: validGalleryImages,
        serviceIds: selectedServices,
        isFeaturedLaunch,
        launchOrder: isFeaturedLaunch && launchOrder !== '' ? parseInt(launchOrder, 10) : null,
        isSpaceInRound,
        spaceRoundImage: isSpaceInRound ? spaceRoundImage.trim() || null : null,
        cardLabel: cardLabel.trim() || name.trim().toUpperCase(),
        isPOA,
        askingPriceNumeric: !isPOA && askingPriceNumeric ? parseFloat(askingPriceNumeric) : null,
        askingCurrency: !isPOA ? askingCurrency : null,
        price: customPrice.trim() || null,
        isPublished: publishImmediately,
      }

      if (!isEditing) {
        // CREATE NEW PROJECT
        const res = await fetch('/api/admin/properties', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })

        const data = await res.json()
        if (!res.ok) {
          throw new Error(data.error || 'Failed to create project')
        }

        setToast({
          type: 'success',
          message: publishImmediately
            ? 'Project created and published successfully!'
            : 'Project created as Draft successfully!',
        })

        setTimeout(() => {
          router.push('/admin/properties?tab=current')
          router.refresh()
        }, 800)
      } else {
        // EDIT EXISTING PROJECT
        // 1. Update descriptive and structural fields
        const descPayload = {
          name: payload.name,
          slug: payload.slug,
          countryId: payload.countryId,
          type: payload.type,
          tagline: payload.tagline,
          description: payload.description,
          metaTitle: payload.metaTitle,
          metaDescription: payload.metaDescription,
          highlights: payload.highlights,
          beds: payload.beds,
          baths: payload.baths,
          area: payload.area,
          locationLine: payload.locationLine,
          cityName: payload.cityName,
          latitude: payload.latitude,
          longitude: payload.longitude,
          mapUrl: payload.mapUrl,
          mainImage: payload.mainImage,
          mainVideoUrl: payload.mainVideoUrl,
          mainVideoMobileUrl: payload.mainVideoMobileUrl,
          spaceRoundImage: payload.spaceRoundImage,
          serviceIds: payload.serviceIds,
          images: payload.images,
          isFeaturedLaunch: payload.isFeaturedLaunch,
          launchOrder: payload.launchOrder,
          isSpaceInRound: payload.isSpaceInRound,
          cardLabel: payload.cardLabel,
          ...(isAgentListing && {
            ownerExpectedPrice: ownerExpectedPrice ? parseFloat(ownerExpectedPrice) : null,
            agentCommissionPct: agentCommissionPct ? parseFloat(agentCommissionPct) : null,
            apexCommissionPct: apexCommissionPct ? parseFloat(apexCommissionPct) : null,
          }),
        }

        const descRes = await fetch(`/api/admin/properties/${initialProperty.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(descPayload),
        })

        if (!descRes.ok) {
          const errData = await descRes.json()
          throw new Error(errData.error || 'Failed to update project details')
        }

        // 2. Update price if explicitly changed
        const currentInitialNum =
          initialProperty.askingPriceNumeric !== null && initialProperty.askingPriceNumeric !== undefined
            ? Number(initialProperty.askingPriceNumeric)
            : null
        const currentInitialCur = initialProperty.askingCurrency || null
        const currentInitialPOA = Boolean(initialProperty.isPOA)
        const currentInitialPrice = (initialProperty.price || '').trim()

        let nextNumericVal =
          !isPOA && askingPriceNumeric.trim() ? parseFloat(askingPriceNumeric) : null
        let nextCurrencyVal = !isPOA && (nextNumericVal !== null || askingCurrency) ? askingCurrency : null
        let nextCustomPrice = !isPOA && customPrice.trim() ? customPrice.trim() : null

        // Auto-extract numeric value and currency if askingPriceNumeric was omitted but custom price exists
        if (!isPOA && nextCustomPrice) {
          const parsed = extractPriceAndCurrency(nextCustomPrice, askingCurrency || 'AED')
          if (parsed) {
            if (nextNumericVal === null) {
              nextNumericVal = parsed.amount
              nextCurrencyVal = parsed.currency
            }
          }
        }

        // If customPrice has a currency conflicting with askingCurrency, don't let stale currency override
        if (!isPOA && nextCustomPrice && nextCurrencyVal) {
          const parsed = extractPriceAndCurrency(nextCustomPrice, nextCurrencyVal)
          if (parsed && parsed.currency !== nextCurrencyVal) {
            nextCustomPrice = null
          }
        }

        const pricingChanged =
          currentInitialPOA !== isPOA ||
          currentInitialNum !== nextNumericVal ||
          (currentInitialNum !== null && currentInitialCur !== nextCurrencyVal) ||
          currentInitialPrice !== (nextCustomPrice || '')

        if (pricingChanged) {
          const priceRes = await fetch(`/api/admin/properties/${initialProperty.id}/price`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              reason: 'Administrative price update via project edit form',
              isPOA,
              askingPriceNumeric: nextNumericVal,
              askingCurrency: nextCurrencyVal,
              price: nextCustomPrice,
            }),
          })

          if (!priceRes.ok) {
            const pErr = await priceRes.json()
            throw new Error(pErr.error || 'Failed to update property price')
          }
        }

        // 3. Update publish status if toggled
        if (publishImmediately && !initialProperty.isPublished) {
          await fetch(`/api/admin/properties/${initialProperty.id}/publish`, { method: 'POST' })
        } else if (!publishImmediately && initialProperty.isPublished) {
          await fetch(`/api/admin/properties/${initialProperty.id}/unpublish`, { method: 'POST' })
        }

        setToast({ type: 'success', message: 'Project changes saved successfully!' })
        setTimeout(() => {
          router.push('/admin/properties?tab=current')
          router.refresh()
        }, 800)
      }
    } catch (err: any) {
      setToast({ type: 'error', message: err.message || 'An error occurred while saving project.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16 font-sans">
      {/* Top Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <Link
            href="/admin/properties?tab=current"
            className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-white mb-2 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Current Projects</span>
          </Link>
          <h1 className="text-xl md:text-2xl font-bold font-display tracking-tight text-white">
            {isEditing ? `Edit Project: ${initialProperty.name}` : 'Add Project'}
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Complete project showcase management. Everything entered here updates public country collections, property detail pages, and service portfolios immediately.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-300 hover:text-white transition-all cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Draft'}
          </button>
          <button
            type="button"
            onClick={() => handleSubmit(true)}
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-[#7DD3FC] hover:bg-[#7DD3FC]/90 text-[#040810] text-xs font-bold transition-all shadow-[0_0_15px_rgba(125,211,252,0.25)] cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Publishing...' : 'Publish Project'}
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`p-4 rounded-xl text-xs flex items-center gap-2.5 shadow-sm transition-all border ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-500/40 text-emerald-950 font-semibold'
              : 'bg-[#FEE2E2] border-2 border-[#DC2626] text-[#7F1D1D] font-bold'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-[#B91C1C]" />
          )}
          <span className="text-xs leading-normal">{toast.message}</span>
        </div>
      )}

      {/* SECTION 1: PROJECT IDENTITY & DESTINATION */}
      <div className="bg-[#070E1C] border border-white/10 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-white/10">
          <Globe className="w-4 h-4 text-[#7DD3FC]" />
          <h2 className="text-sm font-semibold text-white tracking-wide">Project Identity & Destination</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="text-xs text-gray-300 block mb-1.5 font-medium">
              Project Name <span className="text-[#DC2626] font-bold ml-0.5">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#7DD3FC]"
              placeholder="e.g. Verdant House"
              required
            />
          </div>

          <div>
            <label className="text-xs text-gray-300 block mb-1.5 font-medium">
              Country Destination <span className="text-[#DC2626] font-bold ml-0.5">*</span>
            </label>
            <select
              value={countryId}
              onChange={(e) => setCountryId(e.target.value)}
              className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#7DD3FC]"
              required
            >
              {countries.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.displayName || c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Select Exact Location via Map (Google Maps Link) */}
          <div className="md:col-span-2 p-4 rounded-xl bg-[#040810]/70 border border-white/10 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <label className="text-xs font-semibold text-white flex items-center gap-1.5 tracking-wide">
                <MapPin className="w-3.5 h-3.5 text-[#7DD3FC]" />
                <span>Select Exact Location via Map (Google Maps Link)</span>
              </label>
              <span className="text-[10px] font-mono text-[#7DD3FC] bg-[#7DD3FC]/10 border border-[#7DD3FC]/20 px-2 py-0.5 rounded self-start sm:self-auto">
                Powers "Explore via Map" on Client Side
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <input
                  type="url"
                  value={mapUrl}
                  onChange={(e) => {
                    const val = e.target.value
                    setMapUrl(val)
                    if (mapVerified !== null) {
                      setMapVerified(null)
                      setMapError(null)
                    }
                  }}
                  onBlur={() => {
                    if (mapUrl.trim()) handleVerifyMap(mapUrl)
                  }}
                  placeholder="Paste Google Maps URL (e.g. https://www.google.com/maps/place/... or https://maps.app.goo.gl/...)"
                  className="w-full bg-[#070E1C] border border-white/10 rounded-lg pl-9 pr-3 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#7DD3FC]"
                />
                <Globe className="w-4 h-4 text-gray-500 absolute left-3 top-3 pointer-events-none" />
              </div>

              <button
                type="button"
                onClick={() => handleVerifyMap(mapUrl)}
                disabled={verifyingMap || !mapUrl.trim()}
                className="px-4 py-2.5 rounded-lg bg-[#7DD3FC]/15 hover:bg-[#7DD3FC]/25 text-[#7DD3FC] border border-[#7DD3FC]/30 text-xs font-mono font-medium flex items-center justify-center gap-1.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0 shadow-[0_0_12px_rgba(125,211,252,0.12)]"
              >
                {verifyingMap ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Verify Location</span>
                  </>
                )}
              </button>
            </div>

            {/* Verification Status Feedback */}
            {mapVerified === true && (
              <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 animate-in fade-in duration-200">
                <div className="flex items-start sm:items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
                  <div className="text-xs">
                    <span className="font-semibold text-emerald-300 font-mono">
                      ✓ Location Verified
                    </span>
                    {mapDetails?.placeName && (
                      <span className="text-gray-300 ml-2">
                        · {mapDetails.placeName}
                      </span>
                    )}
                    {mapDetails?.lat && mapDetails?.lng && (
                      <span className="text-gray-400 font-mono text-[11px] block sm:inline sm:ml-2">
                        ({mapDetails.lat.toFixed(5)}°, {mapDetails.lng.toFixed(5)}°)
                      </span>
                    )}
                  </div>
                </div>

                <a
                  href={mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-300 hover:text-white underline self-start sm:self-auto shrink-0"
                >
                  <span>Preview on Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}

            {mapVerified === false && mapError && (
              <div className="p-3 rounded-lg bg-[#FEE2E2] border-2 border-[#DC2626] text-[#7F1D1D] text-xs font-bold flex items-center gap-2 animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0" />
                <span>{mapError}</span>
              </div>
            )}

            <p className="text-[11px] text-gray-400 leading-relaxed">
              Paste the Google Maps place link to anchor this property on the client "Explore via Map" button. Coordinates are automatically verified and extracted.
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-white/10 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-gray-400">
              Editorial Narrative &amp; SEO
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {copyUndoSnapshot && (
                <button
                  type="button"
                  onClick={handleUndoCopyAi}
                  className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-[10px] font-mono text-gray-300 flex items-center gap-1 cursor-pointer transition-colors"
                  title="Restore previous Tagline, Description, and SEO fields"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Undo Copy</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => runGeneratePropertyCopy('copy')}
                disabled={!aiStatus.text || generatingCopy !== null || !name.trim()}
                title={
                  !aiStatus.text
                    ? "AI assistant isn't configured"
                    : !name.trim()
                      ? 'Enter Project Name first'
                      : 'Research project & draft Tagline, Description, and SEO Meta tags'
                }
                className={APEX_AI_BUTTON_CLASS}
                style={APEX_AI_BUTTON_STYLE}
              >
                {generatingCopy === 'copy' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#202124]" />
                ) : (
                  <ApexAiLogoIcon size={14} />
                )}
                <span>
                  {generatingCopy === 'copy'
                    ? 'Drafting...'
                    : 'Use Apex AI — Draft Copy & SEO'}
                </span>
              </button>
            </div>
          </div>

          {pendingOverwriteConfirm === 'copy' && (
            <div className="p-3 rounded-lg bg-[#0B1528] border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="text-amber-200 font-mono text-[11px]">
                Existing Tagline, Description, or SEO text will be replaced. Continue?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPendingOverwriteConfirm(null)}
                  className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-gray-300 text-[11px] font-mono cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => runGeneratePropertyCopy('copy', true)}
                  className="px-2.5 py-1 rounded bg-[#7DD3FC] text-[#040810] font-semibold text-[11px] font-mono cursor-pointer"
                >
                  Confirm Replace
                </button>
              </div>
            </div>
          )}

          {aiCopyFeedback && (
            <div
              className={`px-3 py-2 rounded-lg border text-[11px] font-mono flex items-center justify-between gap-2 ${
                aiCopyFeedback.type === 'success'
                  ? 'bg-[#F5EFE6] border-[#D6C7B2] text-[#0B1325]'
                  : 'bg-rose-950/70 border-rose-500/40 text-rose-300'
              }`}
            >
              <span>{aiCopyFeedback.message}</span>
              <button
                type="button"
                onClick={() => setAiCopyFeedback(null)}
                className={`${aiCopyFeedback.type === 'success' ? 'text-[#0B1325]/60 hover:text-[#0B1325]' : 'text-gray-400 hover:text-white'} font-bold cursor-pointer`}
              >
                ×
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-gray-300 block mb-1.5 font-medium">Property Type</label>
            <input
              type="text"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC]"
              placeholder="e.g. Biophilic Villa, Luxury Villa, Sky Residence, Waterfront Estate"
            />
          </div>

          <div>
            <label className="text-xs text-gray-300 block mb-1.5 font-medium">Tagline / Short Summary</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC]"
              placeholder="e.g. An architectural oasis combining biophilic architecture with uncompromising luxury"
            />
          </div>
        </div>

        <div>
          <label className="text-xs text-gray-300 block mb-1.5 font-medium">Project Description</label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full bg-[#040810] border border-white/10 rounded-lg p-3 text-xs text-white focus:outline-none focus:border-[#7DD3FC] resize-y leading-relaxed"
            placeholder="Detailed architectural narrative, spatial flow, and craftsmanship story..."
          />
        </div>

        <div className="pt-3 border-t border-white/10 grid grid-cols-1 gap-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs text-gray-300 font-medium">Meta Title</label>
              <span className="text-[11px] font-mono text-gray-400">
                Ideal length: ~60 characters ({metaTitle.length}/60)
              </span>
            </div>
            <input
              type="text"
              value={metaTitle}
              onChange={(e) => setMetaTitle(e.target.value)}
              className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC]"
              placeholder="Optional SEO title (defaults to property name)"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs text-gray-300 font-medium">Meta Description</label>
              <span className="text-[11px] font-mono text-gray-400">
                Ideal length: ~155 characters ({metaDescription.length}/155)
              </span>
            </div>
            <textarea
              rows={2}
              value={metaDescription}
              onChange={(e) => setMetaDescription(e.target.value)}
              className="w-full bg-[#040810] border border-white/10 rounded-lg p-3 text-xs text-white focus:outline-none focus:border-[#7DD3FC] resize-y leading-relaxed"
              placeholder="Optional SEO description (defaults to property description)"
            />
          </div>
        </div>

        {/* 6 Key Architectural Features & Highlights */}
        <div className="pt-3 border-t border-white/10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-3">
            <div>
              <label className="text-xs font-semibold text-white uppercase tracking-wider font-mono block">
                Key Architectural Features & Highlights (6 Points)
              </label>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Top 3 appear as verification badges on Country Card; all 6 appear on the Property Detail page under the description.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {highlightsUndoSnapshot && (
                <button
                  type="button"
                  onClick={handleUndoHighlightsAi}
                  className="px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-[10px] font-mono text-gray-300 flex items-center gap-1 cursor-pointer transition-colors"
                  title="Restore previous 6 architectural highlights"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Undo 6 Points</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => runGeneratePropertyCopy('highlights')}
                disabled={!aiStatus.text || generatingCopy !== null || !name.trim()}
                title={
                  !aiStatus.text
                    ? "AI assistant isn't configured"
                    : !name.trim()
                      ? 'Enter Project Name first'
                      : 'Research project & autofill 6 key architectural points'
                }
                className={APEX_AI_BUTTON_CLASS}
                style={APEX_AI_BUTTON_STYLE}
              >
                {generatingCopy === 'highlights' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#202124]" />
                ) : (
                  <ApexAiLogoIcon size={14} />
                )}
                <span>
                  {generatingCopy === 'highlights'
                    ? 'Researching...'
                    : 'Use Apex AI — Autofill 6 Points'}
                </span>
              </button>
              <span className="text-[10px] font-mono text-[#7DD3FC] bg-[#7DD3FC]/10 border border-[#7DD3FC]/20 px-2 py-0.5 rounded">
                6 Points System
              </span>
            </div>
          </div>

          {pendingOverwriteConfirm === 'highlights' && (
            <div className="mb-3 p-3 rounded-lg bg-[#0B1528] border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="text-amber-200 font-mono text-[11px]">
                Existing 6-point highlights will be replaced. Continue?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPendingOverwriteConfirm(null)}
                  className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-gray-300 text-[11px] font-mono cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => runGeneratePropertyCopy('highlights', true)}
                  className="px-2.5 py-1 rounded bg-[#7DD3FC] text-[#040810] font-semibold text-[11px] font-mono cursor-pointer"
                >
                  Confirm Replace
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {highlights.map((h, idx) => (
              <div key={idx} className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-md bg-[#040810] border border-white/10 text-[10px] font-mono text-[#7DD3FC] font-semibold flex items-center justify-center shrink-0">
                  0{idx + 1}
                </span>
                <input
                  type="text"
                  value={h}
                  onChange={(e) => {
                    const updated = [...highlights]
                    updated[idx] = e.target.value
                    setHighlights(updated)
                  }}
                  placeholder={DEFAULT_FEATURE_PLACEHOLDERS[idx] || `Architectural feature 0${idx + 1}`}
                  className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC]"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Service Category Selection */}
        <div className="pt-3 border-t border-white/10">
          <label className="text-xs font-semibold text-white uppercase tracking-wider font-mono block mb-1">
            Service Category
          </label>
          <p className="text-[11px] text-gray-400 mb-3">
            Select one or more services (Luxury Villas, Sky Residences, Commercial Properties, Waterfront Residences). The property will automatically show under &quot;Signature Properties&quot; on that service page.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {services.map((s) => {
              const selected = selectedServices.includes(s.id)
              return (
                <button
                  type="button"
                  key={s.id}
                  onClick={() => toggleService(s.id)}
                  className={`p-3 rounded-lg border text-left text-xs transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#7DD3FC]/15 border-[#7DD3FC] text-[#7DD3FC] font-semibold shadow-[0_0_12px_rgba(125,211,252,0.15)]'
                      : 'bg-[#040810] border-white/10 text-gray-400 hover:text-white hover:border-white/20'
                  }`}
                >
                  <Briefcase className={`w-3.5 h-3.5 mb-1.5 ${selected ? 'text-[#7DD3FC]' : 'text-gray-500'}`} />
                  <span className="block truncate font-medium">{s.name}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* SECTION 2: PRICING, SPECIFICATIONS & LOCATION */}
      <div className="bg-[#070E1C] border border-white/10 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-white/10">
          <DollarSign className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-white tracking-wide">Pricing, Specifications & Map Location</h2>
        </div>

        {/* Agent Mandate Financial Breakdown & Commission Settlement (If Agent Submission) */}
        {isAgentListing && (
          <div className="p-5 rounded-xl bg-white/[0.03] border border-amber-500/30 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-amber-400" />
                <h3 className="text-xs font-semibold text-amber-300 uppercase tracking-wider font-mono">
                  Agent Mandate Financial Breakdown &amp; Commission Settlement
                </h3>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                Agent Submitted Listing
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-[11px] text-gray-300 block mb-1">Owner Net Expected Price</label>
                <input
                  type="number"
                  value={ownerExpectedPrice}
                  onChange={(e) => setOwnerExpectedPrice(e.target.value)}
                  placeholder="e.g. 10000000"
                  className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400 font-mono"
                />
                <span className="text-[10px] text-gray-400 block mt-0.5">Net payout to property owner</span>
              </div>

              <div>
                <label className="text-[11px] text-gray-300 block mb-1">Agent Commission (%)</label>
                <input
                  type="number"
                  step="0.01"
                  value={agentCommissionPct}
                  onChange={(e) => setAgentCommissionPct(e.target.value)}
                  placeholder="e.g. 2.00"
                  className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400 font-mono"
                />
                <span className="text-[10px] text-emerald-400 font-mono block mt-0.5">
                  {agentFinancialBreakdown ? `Payout: ${askingCurrency} ${agentFinancialBreakdown.agentPayout.toLocaleString()}` : 'Agent broker cut'}
                </span>
              </div>

              <div>
                <label className="text-[11px] text-gray-300 block mb-1">Apex Platform Fee (%)</label>
                <input
                  type="number"
                  step="0.01"
                  value={apexCommissionPct}
                  onChange={(e) => setApexCommissionPct(e.target.value)}
                  placeholder="e.g. 2.00"
                  className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400 font-mono"
                />
                <span className="text-[10px] text-sky-400 font-mono block mt-0.5">
                  {agentFinancialBreakdown ? `Apex Cut: ${askingCurrency} ${agentFinancialBreakdown.apexPayout.toLocaleString()}` : 'Apex platform fee'}
                </span>
              </div>
            </div>

            {agentFinancialBreakdown && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                <div>
                  <span className="text-[11px] text-amber-200 block font-medium">Calculated Public Asking Price:</span>
                  <span className="text-base font-bold text-white font-mono">
                    {askingCurrency} {agentFinancialBreakdown.publicPrice.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-gray-400 block mt-0.5">
                    (Formula: Owner Net / (1 - (Agent% + Apex%)) = Exact transparent settlement)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={applyCalculatedPrice}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition shadow-sm shrink-0 cursor-pointer"
                >
                  Apply to Asking Price
                </button>
              </div>
            )}
          </div>
        )}

        {/* Pricing */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div className="sm:col-span-2">
            <label className="text-xs text-gray-300 block mb-1.5 font-medium">Asking Price Amount</label>
            <input
              type="number"
              step="any"
              disabled={isPOA}
              value={askingPriceNumeric}
              onChange={(e) => {
                const val = e.target.value
                setAskingPriceNumeric(val)
                if (val && customPrice.trim()) {
                  const parsed = extractPriceAndCurrency(customPrice, askingCurrency || 'AED')
                  if (parsed && (parsed.currency !== askingCurrency || Math.abs(parsed.amount - parseFloat(val)) > 1)) {
                    setCustomPrice('')
                  }
                }
              }}
              placeholder={isPOA ? 'Price on Application' : 'e.g. 280000000'}
              className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC] disabled:opacity-50"
            />
          </div>

          <div>
            <label className="text-xs text-gray-300 block mb-1.5 font-medium">Currency</label>
            <select
              disabled={isPOA}
              value={askingCurrency}
              onChange={(e) => {
                const newCur = e.target.value
                setAskingCurrency(newCur)
                if (customPrice.trim()) {
                  const parsed = extractPriceAndCurrency(customPrice, newCur)
                  if (parsed && parsed.currency !== newCur) {
                    setCustomPrice('')
                  }
                }
              }}
              className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC] disabled:opacity-50"
            >
              {SUPPORTED_CURRENCY_CODES.map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label className="text-xs text-gray-300 block mb-1.5 font-medium">
              Formatted Display Copy <span className="text-gray-500">(Optional override)</span>
            </label>
            <input
              type="text"
              disabled={isPOA}
              value={customPrice}
              onChange={(e) => {
                const val = e.target.value
                setCustomPrice(val)
                if (val.trim()) {
                  const parsed = extractPriceAndCurrency(val, askingCurrency || 'AED')
                  if (parsed) {
                    setAskingPriceNumeric(String(parsed.amount))
                    setAskingCurrency(parsed.currency)
                  }
                }
              }}
              placeholder="e.g. ₹ 28.0 Cr or AED 15M"
              className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC] disabled:opacity-50"
            />
          </div>

          <div className="pt-4 sm:pt-6">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPOA}
                onChange={(e) => setIsPOA(e.target.checked)}
                className="rounded border-white/20 text-[#7DD3FC] focus:ring-0 bg-transparent w-4 h-4 cursor-pointer"
              />
              <span className="text-xs text-gray-300 font-medium">Price on Application (POA)</span>
            </label>
          </div>
        </div>

        {/* Specifications: Bedrooms, Bathrooms, Area */}
        <div className="pt-3 border-t border-white/10">
          <label className="text-xs font-semibold text-white uppercase tracking-wider font-mono block mb-3">
            Specifications (Displayed on Cards &amp; Detail Page)
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs text-gray-300 block mb-1.5 font-medium">Bedrooms</label>
              <input
                type="text"
                value={beds}
                onChange={(e) => setBeds(e.target.value)}
                placeholder="e.g. 6 Bedrooms"
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>

            <div>
              <label className="text-xs text-gray-300 block mb-1.5 font-medium">Bathrooms</label>
              <input
                type="text"
                value={baths}
                onChange={(e) => setBaths(e.target.value)}
                placeholder="e.g. 7 Baths"
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>

            <div>
              <label className="text-xs text-gray-300 block mb-1.5 font-medium">Total Area</label>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="e.g. 10,500 sq ft"
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC]"
              />
            </div>
          </div>
        </div>

        {/* Address and Map Location */}
        <div className="pt-3 border-t border-white/10 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-300 block mb-1.5 font-medium">Project Address / Location Line</label>
              <input
                type="text"
                value={locationLine}
                onChange={(e) => setLocationLine(e.target.value)}
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC]"
                placeholder="e.g. South Mumbai / Crescent Road, Palm Jumeirah"
              />
            </div>

            <div>
              <label className="text-xs text-gray-300 block mb-1.5 font-medium">City</label>
              <input
                type="text"
                value={cityName}
                onChange={(e) => setCityName(e.target.value)}
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC]"
                placeholder="e.g. Mumbai, Dubai"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-300 block mb-1.5 font-medium">Map Latitude</label>
              <input
                type="number"
                step="any"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#7DD3FC]"
                placeholder="e.g. 18.9220"
              />
            </div>
            <div>
              <label className="text-xs text-gray-300 block mb-1.5 font-medium">Map Longitude</label>
              <input
                type="number"
                step="any"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="w-full bg-[#040810] border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#7DD3FC]"
                placeholder="e.g. 72.8347"
              />
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: PROJECT MEDIA ASSETS */}
      <div className="bg-[#070E1C] border border-white/10 rounded-xl p-6 space-y-6">
        <div className="flex items-center gap-2 pb-3 border-b border-white/10">
          <ImageIcon className="w-4 h-4 text-[#7DD3FC]" />
          <div>
            <h2 className="text-sm font-semibold text-white tracking-wide">Project Media Assets</h2>
            <p className="text-[11px] text-gray-400">
              Upload files directly from your computer without CORS errors, or select from library / URL.
            </p>
          </div>
        </div>

        {/* 1. Project Thumbnail Image */}
        <div className="p-4 rounded-xl bg-[#040810] border border-white/10">
          <MediaField
            label="Project Thumbnail Image (Main Showcase Image)"
            value={mainImage}
            onChange={(url) => setMainImage(url)}
            accept="image/*"
            folder="properties"
            countrySlug={selectedCountrySlug}
            projectSlug={effectiveProjectSlug}
            mediaRole="THUMBNAIL"
            placeholder="https://... or /images/..."
          />
          <p className="text-[11px] text-gray-400 mt-2">
            This image is featured on the Country Collection page (&quot;Signature Projects in [Country]&quot;) and in Service Portfolios.
          </p>
        </div>

        {/* 2. Project Video (Desktop & Mobile Art Direction) */}
        <div className="p-4 sm:p-5 rounded-xl bg-[#040810] border border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <Film className="w-4 h-4 text-[#7DD3FC]" />
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider font-mono">
                Project Cinematic Video (Desktop &amp; Mobile Art Direction)
              </h3>
            </div>
            <span className="text-[10px] font-mono text-[#7DD3FC] bg-[#7DD3FC]/10 border border-[#7DD3FC]/20 px-2 py-0.5 rounded">
              Desktop (16:9) + Mobile (9:16)
            </span>
          </div>

          <p className="text-xs text-gray-400">
            Provide separate video cuts tailored for 16:9 widescreen desktop screens vs. 9:16 vertical smartphone/tablet/iPad screens. Featured in the full-screen cinematic hero and the New Launch showcase if enabled.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            {/* Desktop Video (16:9) */}
            <div className="p-3.5 rounded-lg bg-[#070E1C] border border-white/10 space-y-2">
              <div className="flex items-center gap-2 mb-1">
                <Monitor className="w-3.5 h-3.5 text-[#7DD3FC]" />
                <span className="text-xs font-semibold text-white">Desktop Video (16:9 Landscape)</span>
              </div>
              <MediaField
                label="Desktop Video (MP4 / WebM / MOV)"
                value={mainVideoUrl}
                onChange={(url) => setMainVideoUrl(url)}
                accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm,.m4v"
                folder="properties"
                countrySlug={selectedCountrySlug}
                projectSlug={effectiveProjectSlug}
                mediaRole="HERO_VIDEO"
                placeholder="https://... or /videos/..."
              />
              <p className="text-[10px] text-gray-500 font-mono">
                High-res 16:9 widescreen (1080p / 4K) for laptops &amp; desktops.
              </p>
            </div>

            {/* Mobile / Reels Video (9:16) */}
            <div className="p-3.5 rounded-lg bg-[#070E1C] border border-white/10 space-y-2">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-3.5 h-3.5 text-[#7DD3FC]" />
                  <span className="text-xs font-semibold text-white">Mobile Video (9:16 Portrait / Reels)</span>
                </div>
                {mainVideoMobileUrl ? (
                  <span className="text-[9px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded">
                    Active
                  </span>
                ) : (
                  <span className="text-[9px] font-mono text-gray-500">
                    Inherits Desktop
                  </span>
                )}
              </div>
              <MediaField
                label="Mobile Video (9:16 Vertical)"
                value={mainVideoMobileUrl}
                onChange={(url) => setMainVideoMobileUrl(url)}
                accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm,.m4v"
                folder="properties"
                countrySlug={selectedCountrySlug}
                projectSlug={effectiveProjectSlug}
                mediaRole="HERO_VIDEO"
                placeholder="https://... or /videos/..."
              />
              <p className="text-[10px] text-gray-500 font-mono">
                Vertical 9:16 portrait (Reels/Shorts) for phones, tablets &amp; iPads. If empty, falls back to desktop video.
              </p>
            </div>
          </div>
        </div>

        {/* 3. Multiple Project Images & Descriptions (Gallery) */}
        <div className="pt-2 border-t border-white/10 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider font-mono">
                Multiple Project Images &amp; Descriptions
              </h3>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Add individual gallery images with bespoke names &amp; descriptions. These are displayed in Section 3 &quot;Architectural Spaces &amp; Finishes&quot; on the public property page.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={analyzeEmptyGallerySlots}
                disabled={
                  !aiStatus.vision ||
                  analyzingAllSlots ||
                  analyzingSlot !== null ||
                  galleryImages.every((g) => !g.url.trim() || !isSlotNeedsAiDescription(g))
                }
                title={
                  !aiStatus.vision
                    ? "AI assistant isn't configured"
                    : 'Sequentially analyze uploaded gallery images with empty descriptions'
                }
                className="px-2.5 py-1 rounded-md bg-[#0B1528] hover:bg-[#11203B] border border-[#7DD3FC]/30 text-[10px] font-mono text-[#7DD3FC] flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                {analyzingAllSlots ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                <span>{analyzingAllSlots ? 'Analyzing...' : 'Analyze Empty Slots'}</span>
              </button>
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-md shrink-0">
                {galleryImages.filter((g) => g.url.trim()).length} of {galleryImages.length} configured
              </span>
            </div>
          </div>

          {/* Gallery Slots List (Default 5 Slots) */}
          <div className="space-y-4">
            {galleryImages.map((slot, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-[#040810] border border-white/10 flex flex-col md:flex-row gap-4 relative group"
              >
                {/* Left Column: Image Upload & Preview Box */}
                <div className="w-full md:w-56 shrink-0 flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-mono text-[#7DD3FC] uppercase tracking-wider font-semibold">
                      Space 0{idx + 1}
                    </span>
                    {uploadingSlot === idx && (
                      <span className="text-[10px] font-mono text-amber-400 flex items-center gap-1">
                        <Loader2 className="w-3 h-3 animate-spin" /> Uploading...
                      </span>
                    )}
                  </div>

                  {/* Thumbnail / Upload Box */}
                  <div className="relative aspect-video rounded-lg border border-white/10 overflow-hidden bg-[#070E1C] flex items-center justify-center group/box">
                    {slot.url ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={slot.url}
                          alt={slot.alt || 'Gallery image'}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            ;(e.currentTarget as HTMLElement).style.display = 'none'
                          }}
                        />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover/box:opacity-100 flex items-center justify-center gap-2 transition-opacity">
                          <label className="px-2.5 py-1 rounded bg-[#7DD3FC] text-[#040810] text-[10px] font-semibold cursor-pointer">
                            Replace
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                if (e.target.files && e.target.files[0]) {
                                  handleGalleryFileUpload(idx, e.target.files[0])
                                }
                                e.currentTarget.value = ''
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => handleSlotChange(idx, 'url', '')}
                            className="px-2.5 py-1 rounded bg-rose-500/80 text-white text-[10px] font-semibold cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </>
                    ) : (
                      <label className="flex flex-col items-center justify-center p-3 text-center cursor-pointer hover:bg-white/[0.02] w-full h-full transition-colors">
                        <UploadCloud className="w-5 h-5 text-gray-400 mb-1 group-hover/box:text-[#7DD3FC] transition-colors" />
                        <span className="text-[11px] font-medium text-white">Upload from Explorer</span>
                        <span className="text-[9px] text-gray-500 font-mono mt-0.5">Click to choose image</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              handleGalleryFileUpload(idx, e.target.files[0])
                            }
                            e.currentTarget.value = ''
                          }}
                        />
                      </label>
                    )}
                  </div>

                  {/* Manual URL Input + From Library button */}
                  <div className="mt-2 flex items-center gap-1.5">
                    <input
                      type="text"
                      value={slot.url}
                      onChange={(e) => handleSlotChange(idx, 'url', e.target.value)}
                      placeholder="https://... or R2 URL"
                      className="flex-1 min-w-0 bg-[#070E1C] border border-white/10 rounded px-2.5 py-1 text-[10px] text-white font-mono focus:outline-none focus:border-[#7DD3FC]"
                    />
                    <button
                      type="button"
                      onClick={() => setLibrarySlotIdx(idx)}
                      className="px-2 py-1 rounded bg-[#0B1528] hover:bg-[#11203B] border border-white/15 text-[10px] font-mono text-[#7DD3FC] flex items-center gap-1 shrink-0 cursor-pointer"
                      title="Choose from Media Library"
                    >
                      <FolderOpen className="w-3 h-3" />
                      <span>Library</span>
                    </button>
                  </div>

                  {/* In-Place Slot Upload Feedback (No scrolling required) */}
                  {gallerySlotFeedback[idx] && (
                    <div
                      className={`mt-1.5 px-2.5 py-1.5 rounded-md text-[10px] font-mono flex items-center justify-between gap-1.5 border transition-all ${
                        gallerySlotFeedback[idx].type === 'success'
                          ? 'bg-[#F5EFE6] border-[#D6C7B2] text-[#0B1325]'
                          : 'bg-rose-950/90 border-rose-500/60 text-rose-300'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {gallerySlotFeedback[idx].type === 'success' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#0B1325] shrink-0" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        )}
                        <span className="truncate">{gallerySlotFeedback[idx].message}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setGallerySlotFeedback((prev) => {
                            const next = { ...prev }
                            delete next[idx]
                            return next
                          })
                        }
                        className={`${gallerySlotFeedback[idx].type === 'success' ? 'text-[#0B1325]/60 hover:text-[#0B1325]' : 'text-gray-400 hover:text-white'} px-1 font-bold text-xs shrink-0`}
                        title="Dismiss"
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>

                {/* Right Column: Name & Description */}
                <div className="flex-1 space-y-2.5 min-w-0 pr-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-white/5">
                    <span className="text-[10px] font-mono text-gray-400 uppercase tracking-wider">
                      Architectural Details
                    </span>
                    <div className="flex items-center gap-1.5">
                      {slotUndoMap[idx] && (
                        <button
                          type="button"
                          onClick={() => handleUndoSlotAi(idx)}
                          className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 border border-white/15 text-[10px] font-mono text-gray-300 flex items-center gap-1 cursor-pointer transition-colors"
                          title="Restore previous title and description"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Undo</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => analyzeGallerySlot(idx)}
                        disabled={!slot.url.trim() || !aiStatus.vision || analyzingSlot !== null || analyzingAllSlots}
                        title={
                          !aiStatus.vision
                            ? "AI assistant isn't configured"
                            : !slot.url.trim()
                              ? 'Upload or select an image first'
                              : 'Analyze image with Apex AI to fill title & description'
                        }
                        className={APEX_AI_BUTTON_CLASS}
                        style={APEX_AI_BUTTON_STYLE}
                      >
                        {analyzingSlot === idx ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#202124]" />
                        ) : (
                          <ApexAiLogoIcon size={14} />
                        )}
                        <span>
                          {analyzingSlot === idx ? 'Analyzing...' : 'Use Apex AI — Analyze Image'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-mono text-gray-300 block mb-1">
                      Image Name / Architectural Title
                    </label>
                    <input
                      type="text"
                      value={slot.alt}
                      onChange={(e) => handleSlotChange(idx, 'alt', e.target.value)}
                      placeholder="e.g. Master Living Salon, Private Primary Sanctuary"
                      className="w-full bg-[#070E1C] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-mono text-gray-300 block mb-1">
                      Individual Image Description (Architectural Spaces &amp; Finishes)
                    </label>
                    <textarea
                      rows={2}
                      value={slot.description}
                      onChange={(e) => handleSlotChange(idx, 'description', e.target.value)}
                      placeholder="e.g. Master suite with panoramic Gulf views, private terrace, and bookmatched travertine bathroom."
                      className="w-full bg-[#070E1C] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7DD3FC] resize-none"
                    />
                  </div>
                </div>

                {/* Remove Slot Button */}
                <button
                  type="button"
                  onClick={() => handleRemoveSlot(idx)}
                  className="absolute top-3 right-3 p-1.5 rounded-lg text-gray-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  title="Remove this image slot"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Add More Images Button */}
          <div className="pt-2 flex justify-center">
            <button
              type="button"
              onClick={handleAddMoreSlots}
              className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-white flex items-center gap-2 transition-all cursor-pointer hover:border-[#7DD3FC]/50"
            >
              <Plus className="w-4 h-4 text-[#7DD3FC]" />
              <span>Add More Images (+ Slot {galleryImages.length + 1})</span>
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 4: CURATION FLAGS (NEW LAUNCH & SPACES IN THE ROUND) */}
      <div className="bg-[#070E1C] border border-white/10 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-white/10">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-white tracking-wide">Showcase &amp; Curations</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* New Launch: Yes/No */}
          <div className="p-4 rounded-xl bg-[#040810] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-400" />
                <div>
                  <span className="text-xs font-semibold text-white block">New Launch Showcase</span>
                  <span className="text-[10px] text-gray-500">Showcase in full-screen cinematic stack</span>
                </div>
              </div>
              <div className="flex items-center bg-[#070E1C] border border-white/10 rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => setIsFeaturedLaunch(true)}
                  className={`px-3 py-1 rounded text-xs font-semibold transition-all cursor-pointer ${
                    isFeaturedLaunch
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setIsFeaturedLaunch(false)}
                  className={`px-3 py-1 rounded text-xs font-semibold transition-all cursor-pointer ${
                    !isFeaturedLaunch
                      ? 'bg-white/10 text-white'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  No
                </button>
              </div>
            </div>

            {isFeaturedLaunch && (
              <div className="pt-2 border-t border-white/5 space-y-2.5">
                <div>
                  <label className="text-[11px] font-mono text-gray-300 block mb-1">
                    Launch Display Order <span className="text-gray-500">(1, 2, 3...)</span>
                  </label>
                  <input
                    type="number"
                    value={launchOrder}
                    onChange={(e) => setLaunchOrder(e.target.value)}
                    className="w-full bg-[#070E1C] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-[#7DD3FC]"
                    placeholder="1"
                  />
                </div>

                <div className="p-2.5 rounded-lg bg-[#070E1C] border border-white/10 text-[11px] font-mono text-gray-300 space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-gray-400">Desktop Video:</span>
                    <span className={mainVideoUrl ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
                      {mainVideoUrl ? '✓ Configured' : '⚠ Not set yet'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-gray-400">Mobile Video (9:16):</span>
                    <span className={mainVideoMobileUrl ? 'text-emerald-400 font-bold' : 'text-[#7DD3FC]'}>
                      {mainVideoMobileUrl ? '✓ Configured' : '● Inherits desktop'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Spaces in the Round: Yes/No */}
          <div className="p-4 rounded-xl bg-[#040810] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Orbit className="w-4 h-4 text-purple-400" />
                <div>
                  <span className="text-xs font-semibold text-white block">Spaces in the Round</span>
                  <span className="text-[10px] text-gray-500">Showcase in 360° circular showcase section</span>
                </div>
              </div>
              <div className="flex items-center bg-[#070E1C] border border-white/10 rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => setIsSpaceInRound(true)}
                  className={`px-3 py-1 rounded text-xs font-semibold transition-all cursor-pointer ${
                    isSpaceInRound
                      ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setIsSpaceInRound(false)}
                  className={`px-3 py-1 rounded text-xs font-semibold transition-all cursor-pointer ${
                    !isSpaceInRound
                      ? 'bg-white/10 text-white'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  No
                </button>
              </div>
            </div>

            {isSpaceInRound && (
              <div className="pt-2 border-t border-white/5 space-y-3">
                <MediaField
                  label="Spaces in the Round Card Image"
                  value={spaceRoundImage}
                  onChange={(url) => setSpaceRoundImage(url)}
                  accept="image/*"
                  folder="properties"
                  countrySlug={selectedCountrySlug}
                  projectSlug={effectiveProjectSlug}
                  mediaRole="SPACE_ROUND"
                  placeholder="https://... or /images/..."
                />

                <div>
                  <label className="text-[11px] font-mono text-gray-300 block mb-1">
                    Carousel Card Title Display <span className="text-gray-500">(Defaults to Project Name)</span>
                  </label>
                  <input
                    type="text"
                    value={cardLabel}
                    onChange={(e) => setCardLabel(e.target.value)}
                    placeholder={name ? name.toUpperCase() : 'e.g. THE MARBLE SANCTUARY'}
                    className="w-full bg-[#070E1C] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white font-mono uppercase focus:outline-none focus:border-[#7DD3FC]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* FOOTER ACTIONS */}
      {toast && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center justify-between gap-3 shadow-md border ${
            toast.type === 'success'
              ? 'bg-[#0B1E19] border-emerald-500/50 text-emerald-200'
              : 'bg-[#2A0E13] border-rose-500/60 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span className="font-medium truncate">{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-gray-400 hover:text-white text-xs px-1.5 py-0.5 rounded transition-colors"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex items-center justify-between pt-4 border-t border-white/10">
        <Link
          href="/admin/properties?tab=current"
          className="text-xs text-gray-400 hover:text-white transition-colors"
        >
          Cancel
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-300 hover:text-white transition-all cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save as Draft'}
          </button>

          <button
            type="button"
            onClick={() => handleSubmit(true)}
            disabled={saving}
            className="px-6 py-2.5 rounded-lg bg-[#7DD3FC] hover:bg-[#7DD3FC]/90 text-[#040810] text-xs font-bold transition-all shadow-[0_0_20px_rgba(125,211,252,0.3)] cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Publishing...' : 'Publish Project'}
          </button>
        </div>
      </div>

      <MediaLibraryModal
        open={librarySlotIdx !== null}
        title={`Choose Media for: Space 0${(librarySlotIdx ?? 0) + 1}`}
        initialFolder="properties"
        acceptFilter="image"
        onSelect={(url) => {
          if (librarySlotIdx !== null) {
            handleSlotChange(librarySlotIdx, 'url', url)
          }
          setLibrarySlotIdx(null)
        }}
        onClose={() => setLibrarySlotIdx(null)}
      />

      {/* Floating Viewport Toast (Permanently in view without scrolling) */}
      {toast && (
        <aside
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-[99999] max-w-sm w-[calc(100vw-3rem)] pointer-events-auto"
        >
          <div
            className={`p-4 rounded-xl shadow-2xl flex items-start gap-3 border backdrop-blur-md transition-all duration-200 animate-in fade-in slide-in-from-bottom-4 ${
              toast.type === 'success'
                ? 'bg-[#0B1E19]/95 border-emerald-500/60 text-emerald-100 shadow-[0_10px_30px_rgba(16,185,129,0.3)]'
                : 'bg-[#2A0E13]/95 border-rose-500/70 text-rose-100 shadow-[0_10px_30px_rgba(244,63,94,0.35)]'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 text-xs font-medium leading-relaxed">{toast.message}</div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-gray-400 hover:text-white p-1 -mr-1 -mt-1 rounded transition-colors text-sm font-bold"
              aria-label="Close notification"
            >
              ×
            </button>
          </div>
        </aside>
      )}
    </div>
  )
}
