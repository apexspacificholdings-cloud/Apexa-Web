'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Building2,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Send,
  CalendarPlus,
  Award,
  Search,
  Plus,
  X,
  Lock,
  Eye,
  Sparkles,
} from 'lucide-react'
import {
  AGENT_ALLOWED_LEAD_STATUSES,
  LEAD_STATUS_META,
  requiresOutcomeReason,
} from '@/lib/leads'
import { SUPPORTED_CURRENCY_CODES, formatCurrencyAmount } from '@/config/currencies'
import { LeadStatus } from '@prisma/client'
import ApexAiCrmChatbox from './ApexAiCrmChatbox'
import { ApexAiLogoIcon, APEX_AI_BUTTON_CLASS, APEX_AI_BUTTON_STYLE } from '@/components/ai/ApexAiButton'

interface LeadDetail {
  id: string
  leadRef: string
  name: string
  email: string | null
  phone: string | null
  country: string | null
  status: LeadStatus
  source: string
  assignedAgentAt: string | null
  firstContactedAt: string | null
  preferredCountry: string | null
  preferredCategory: string | null
  budgetMin: number | null
  isDeleted?: boolean
  deletedReason?: string | null
  budgetMax: number | null
  budgetCurrency: string | null
  preferredBedrooms: number | null
  purchasePurpose: string | null
  preferredChannel: string | null
  requirementsSummary: string | null
  outcomeReason: string | null
  outcomeNotes: string | null
  assignedSqft: number | null
  commissionRatePerSqft: number | null
  estimatedCommission: number | null
  commissionCurrency: string | null
  commissionStatus: string | null
  createdAt: string
  propertyInterests: Array<{
    id: string
    source: string | null
    pipelineStatus?: LeadStatus
    notes: string | null
    recommendedByAgent: { id: string; name: string; agentCode: string } | null
    property: {
      id: string
      name: string
      slug: string
      cityName: string | null
      price: string | null
      askingPriceNumeric: string | number | null
      askingCurrency: string | null
      type: string | null
      hasCompletedDeal: boolean
      country: { name: string } | null
    }
  }>
  enquiries: Array<{
    id: string
    enquiryRef: string
    subject: string | null
    message: string | null
    submittedAt: string
    property: { id: string; name: string } | null
    replies: Array<{
      id: string
      channel: string
      direction: string
      body: string
      sentAt: string
    }>
  }>
  communications: Array<{
    id: string
    channel: string
    direction: string
    summary: string
    outcome: string | null
    isInternalNote: boolean
    createdAt: string
    agent: { name: string; agentCode: string } | null
    admin: { name: string | null; email: string } | null
  }>
  followUps: Array<{
    id: string
    title: string
    channel: string
    status: 'PENDING' | 'COMPLETED' | 'CANCELLED'
    dueAt: string
    notes: string | null
    outcome: string | null
    reminderEnabled: boolean
    property: { id: string; name: string } | null
  }>
  deals: Array<{
    id: string
    dealRef: string
    status: string
    actualSalePrice: string | number | null
    saleCurrency: string | null
    submittedAt: string | null
    closedAt: string | null
    property: { id: string; name: string; cityName: string | null }
  }>
}

interface InventoryProperty {
  id: string
  name: string
  slug?: string
  cityName: string | null
  locationLine: string | null
  latitude: number | null
  longitude: number | null
  mapUrl: string | null
  shortDescription: string | null
  description: string | null
  highlights: string[]
  mainImage: string | null
  beds: string | null
  baths: string | null
  area: string | null
  price: string | null
  askingPriceNumeric: number | null
  askingCurrency: string | null
  type: string | null
  mandateType: string | null
  country: { name: string; displayName?: string; region?: string; slug?: string } | null
  convertedPriceInBudgetCurrency: number | null
  budgetCurrency: string | null
}

const EMAIL_TEMPLATES: Array<{
  key: string
  label: string
  subject: string
  body: string
}> = [
  {
    key: 'intro',
    label: 'Initial Introduction & Discovery Call',
    subject: 'Introduction from Apex Pacific Holdings — Your Property Enquiry',
    body: `Dear {{leadName}},\n\nThank you for your interest with Apex Pacific Holdings. My name is {{agentName}}, and I will be your dedicated property advisor.\n\nPurpose: [Briefly state purpose — e.g. understand your investment goals & preferred locations]\nProposed Call / Meeting Time: [Insert Date & Time]\n\nPlease let me know if this time works for you or share a convenient slot.\n\nWarm regards,\n{{agentName}}\nApex Pacific Holdings`,
  },
  {
    key: 'followup',
    label: 'Scheduled Follow-Up & Next Steps',
    subject: 'Follow-Up: {{propertyName}} — Next Steps',
    body: `Dear {{leadName}},\n\nI am following up regarding {{propertyName}} and our recent conversation.\n\nPurpose of Follow-Up: [Edit purpose — e.g. share updated pricing, floor plans, or discuss viewing]\nConnect Time: [Insert Date & Time]\n\nLet me know your thoughts so we can move forward smoothly.\n\nBest regards,\n{{agentName}}\nApex Pacific Holdings`,
  },
  {
    key: 'recommendation',
    label: 'Tailored Property Recommendation',
    subject: 'Curated Property Recommendation for You — {{propertyName}}',
    body: `Dear {{leadName}},\n\nBased on your requirements and budget, I have shortlisted {{propertyName}} for your review.\n\nKey Highlights: [Add 2-3 highlights, price & location details]\nNext Step / Call Time: [Insert Date & Time to walk through details]\n\nReply anytime if you would like the full dossier or to arrange a private viewing.\n\nBest regards,\n{{agentName}}\nApex Pacific Holdings`,
  },
  {
    key: 'viewing',
    label: 'Viewing / Discussion Confirmation',
    subject: 'Confirmation: Property Discussion / Viewing for {{propertyName}}',
    body: `Dear {{leadName}},\n\nThis is a quick note to confirm our upcoming discussion regarding {{propertyName}}.\n\nDate & Time: [Insert Date & Time]\nAgenda: [Viewing / Pricing Breakdown / Reservation Process]\n\nLooking forward to speaking with you.\n\nWarm regards,\n{{agentName}}\nApex Pacific Holdings`,
  },
]

export default function AgentLeadDetailClient({
  leadId,
  agentName,
  agentEmail,
}: {
  leadId: string
  agentName?: string
  agentEmail?: string
}) {
  const [lead, setLead] = useState<LeadDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Status update + Lost/Not Interested modal
  const [pendingOutcomeStatus, setPendingOutcomeStatus] = useState<LeadStatus | null>(null)
  const [outcomeReason, setOutcomeReason] = useState('')
  const [outcomeNotes, setOutcomeNotes] = useState('')

  // Buying requirements edit
  const [reqCountry, setReqCountry] = useState('')
  const [reqCategory, setReqCategory] = useState('')
  const [reqBudgetMin, setReqBudgetMin] = useState('')
  const [reqBudgetMax, setReqBudgetMax] = useState('')
  const [reqCurrency, setReqCurrency] = useState('USD')
  const [reqBedrooms, setReqBedrooms] = useState('')
  const [reqPurpose, setReqPurpose] = useState('')
  const [reqChannel, setReqChannel] = useState('')
  const [reqSummary, setReqSummary] = useState('')
  const [savingReq, setSavingReq] = useState(false)

  // Communication form
  const [commChannel, setCommChannel] = useState<'CALL' | 'WHATSAPP' | 'EMAIL' | 'MEETING' | 'OTHER'>('CALL')
  const [commDirection, setCommDirection] = useState<'OUTBOUND' | 'INBOUND'>('OUTBOUND')
  const [commTemplateKey, setCommTemplateKey] = useState('')
  const [commEmailSubject, setCommEmailSubject] = useState('')
  const [commSummary, setCommSummary] = useState('')
  const [commOutcome, setCommOutcome] = useState('')
  const [commInternal, setCommInternal] = useState(false)
  const [commSendEmail, setCommSendEmail] = useState(false)
  const [commSending, setCommSending] = useState(false)

  // Follow-up form
  const [fuTitle, setFuTitle] = useState('')
  const [fuChannel, setFuChannel] = useState('CALL')
  const [fuDueAt, setFuDueAt] = useState('')
  const [fuReminder, setFuReminder] = useState(true)
  const [fuNotes, setFuNotes] = useState('')
  const [fuSaving, setFuSaving] = useState(false)
  const [completingFollowUp, setCompletingFollowUp] = useState<{ id: string; title: string } | null>(null)
  const [completeOutcome, setCompleteOutcome] = useState('')
  const [completingSaving, setCompletingSaving] = useState(false)

  // Property Recommendation & Multi-Currency Budget Explorer
  const [invSearch, setInvSearch] = useState('')
  const [invBudget, setInvBudget] = useState('')
  const [invBudgetCurrency, setInvBudgetCurrency] = useState('USD')
  const [invTolerancePct, setInvTolerancePct] = useState('20')
  const [invResults, setInvResults] = useState<InventoryProperty[]>([])
  const [invSearching, setInvSearching] = useState(false)
  const [aiMatching, setAiMatching] = useState(false)
  const [aiMatches, setAiMatches] = useState<
    Array<{
      id: string
      name: string
      cityName: string | null
      countryName: string
      type: string | null
      price: string | null
      fitReason: string
    }>
  >([])
  const [selectedInventoryProp, setSelectedInventoryProp] = useState<InventoryProperty | null>(null)
  const [liveFxRates, setLiveFxRates] = useState<Record<string, number>>({})
  const [quickViewTargetCurrency, setQuickViewTargetCurrency] = useState('USD')

  // Submit Deal modal
  const [showDealModal, setShowDealModal] = useState(false)
  const [dealPropId, setDealPropId] = useState('')

  useEffect(() => {
    if (selectedInventoryProp || showDealModal) {
      const prev = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = prev
      }
    }
  }, [selectedInventoryProp, showDealModal])
  const [dealPrice, setDealPrice] = useState('')
  const [dealCurrency, setDealCurrency] = useState('USD')
  const [dealDate, setDealDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [dealNotes, setDealNotes] = useState('')
  const [dealDocs, setDealDocs] = useState<Array<{ name: string; url: string }>>([])
  const [dealDocUploading, setDealDocUploading] = useState(false)
  const [dealSubmitting, setDealSubmitting] = useState(false)

  const showMsg = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text })
    setTimeout(() => setBanner(null), 4500)
  }

  const fetchLead = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/agent/leads/${leadId}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load lead.')
      const l: LeadDetail = data.lead
      setLead(l)
      setReqCountry(l.preferredCountry || '')
      setReqCategory(l.preferredCategory || '')
      setReqBudgetMin(l.budgetMin !== null ? String(l.budgetMin) : '')
      setReqBudgetMax(l.budgetMax !== null ? String(l.budgetMax) : '')
      setReqCurrency(l.budgetCurrency || 'USD')
      setReqBedrooms(l.preferredBedrooms !== null ? String(l.preferredBedrooms) : '')
      setReqPurpose(l.purchasePurpose || '')
      setReqChannel(l.preferredChannel || '')
      setReqSummary(l.requirementsSummary || '')
      if (l.budgetCurrency) setInvBudgetCurrency(l.budgetCurrency)
      if (!invBudget && (l.budgetMax || l.budgetMin)) {
        setInvBudget(String(l.budgetMax ?? l.budgetMin))
      }

      if (l.propertyInterests.length > 0 && !dealPropId) {
        const firstProp = l.propertyInterests[0].property
        setDealPropId(firstProp.id)
        if (firstProp.askingCurrency) setDealCurrency(firstProp.askingCurrency)
        if (firstProp.askingPriceNumeric) setDealPrice(String(firstProp.askingPriceNumeric))
      }
    } catch (err: any) {
      showMsg('error', err?.message || 'Failed to load lead.')
    } finally {
      setLoading(false)
    }
  }, [leadId, dealPropId])

  useEffect(() => {
    fetchLead()
  }, [fetchLead])

  useEffect(() => {
    fetch('/api/currency/live', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.usdPerUnit) setLiveFxRates(d.usdPerUnit)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    const t = setTimeout(async () => {
      setInvSearching(true)
      try {
        const qs = new URLSearchParams()
        if (invSearch.trim()) qs.set('search', invSearch.trim())
        const bNum = Number(invBudget)
        if (invBudget.trim() && Number.isFinite(bNum) && bNum > 0) {
          qs.set('budget', String(bNum))
          qs.set('budgetCurrency', invBudgetCurrency || 'USD')
          qs.set('tolerancePct', invTolerancePct || '20')
        }
        const res = await fetch(`/api/agent/properties/inventory?${qs.toString()}`, {
          cache: 'no-store',
        })
        if (res.ok) {
          const data = await res.json()
          setInvResults(data.properties || [])
        }
      } finally {
        setInvSearching(false)
      }
    }, 220)
    return () => clearTimeout(t)
  }, [invSearch, invBudget, invBudgetCurrency, invTolerancePct])

  const handleStatusSelect = async (nextStatus: LeadStatus) => {
    if (requiresOutcomeReason(nextStatus)) {
      setPendingOutcomeStatus(nextStatus)
      setOutcomeReason('')
      setOutcomeNotes('')
      return
    }
    try {
      const res = await fetch(`/api/agent/leads/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update status.')
      showMsg('success', `Status updated to ${LEAD_STATUS_META[nextStatus]?.label || nextStatus}.`)
      fetchLead()
    } catch (err: any) {
      showMsg('error', err?.message || 'Failed to update status.')
    }
  }

  const handleConfirmOutcome = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pendingOutcomeStatus || !outcomeReason.trim()) return
    try {
      const res = await fetch(`/api/agent/leads/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: pendingOutcomeStatus,
          outcomeReason: outcomeReason.trim(),
          outcomeNotes: outcomeNotes.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update status.')
      setPendingOutcomeStatus(null)
      showMsg('success', 'Lead outcome updated.')
      fetchLead()
    } catch (err: any) {
      showMsg('error', err?.message || 'Failed to save outcome.')
    }
  }

  const handleSaveRequirements = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingReq(true)
    try {
      const res = await fetch(`/api/agent/leads/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preferredCountry: reqCountry.trim() || null,
          preferredCategory: reqCategory.trim() || null,
          budgetMin: reqBudgetMin ? Number(reqBudgetMin) : null,
          budgetMax: reqBudgetMax ? Number(reqBudgetMax) : null,
          budgetCurrency: reqCurrency || null,
          preferredBedrooms: reqBedrooms ? parseInt(reqBedrooms, 10) : null,
          purchasePurpose: reqPurpose.trim() || null,
          preferredChannel: reqChannel.trim() || null,
          requirementsSummary: reqSummary.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save requirements.')
      showMsg('success', 'Buying requirements saved.')
      fetchLead()
    } catch (err: any) {
      showMsg('error', err?.message || 'Failed to save requirements.')
    } finally {
      setSavingReq(false)
    }
  }

  const applyEmailTemplate = (templateKey: string) => {
    setCommTemplateKey(templateKey)
    const tpl = EMAIL_TEMPLATES.find((t) => t.key === templateKey)
    if (!tpl || !lead) return
    const propName = lead.propertyInterests[0]?.property.name || 'our selected property'
    const advName = agentName || 'Your Apex Property Advisor'
    const replaceVars = (str: string) =>
      str
        .replaceAll('{{leadName}}', lead.name)
        .replaceAll('{{agentName}}', advName)
        .replaceAll('{{propertyName}}', propName)

    setCommEmailSubject(replaceVars(tpl.subject))
    setCommSummary(replaceVars(tpl.body))
    if (lead.email) setCommSendEmail(true)
  }

  const handleRecordCommunication = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!commSummary.trim()) return
    setCommSending(true)
    try {
      const willSendEmail = commChannel === 'EMAIL' && !commInternal && commSendEmail
      const res = await fetch(`/api/agent/leads/${leadId}/communications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: commChannel,
          direction: commDirection,
          summary: commSummary.trim(),
          outcome: commOutcome.trim() || null,
          isInternalNote: commInternal,
          sendEmail: willSendEmail,
          emailSubject: willSendEmail && commEmailSubject.trim() ? commEmailSubject.trim() : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to record communication.')
      setCommSummary('')
      setCommOutcome('')
      setCommEmailSubject('')
      setCommTemplateKey('')
      setCommSendEmail(false)
      showMsg('success', commInternal ? 'Private internal note saved.' : 'Interaction recorded.')
      fetchLead()
    } catch (err: any) {
      showMsg('error', err?.message || 'Failed to record communication.')
    } finally {
      setCommSending(false)
    }
  }

  const handleScheduleFollowUp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fuTitle.trim() || !fuDueAt) return
    setFuSaving(true)
    try {
      const res = await fetch(`/api/agent/leads/${leadId}/follow-ups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: fuTitle.trim(),
          channel: fuChannel,
          dueAt: new Date(fuDueAt).toISOString(),
          reminderEnabled: fuReminder,
          notes: fuNotes.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to schedule follow-up.')
      setFuTitle('')
      setFuDueAt('')
      setFuNotes('')
      showMsg('success', 'Follow-up scheduled.')
      fetchLead()
    } catch (err: any) {
      showMsg('error', err?.message || 'Failed to schedule follow-up.')
    } finally {
      setFuSaving(false)
    }
  }

  const handleFollowUpStatus = async (
    followUpId: string,
    status: 'COMPLETED' | 'CANCELLED' | 'PENDING',
    title?: string
  ) => {
    if (status === 'COMPLETED') {
      setCompletingFollowUp({ id: followUpId, title: title || 'Follow-up' })
      setCompleteOutcome('')
      return
    }
    try {
      const res = await fetch(`/api/agent/leads/${leadId}/follow-ups`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ followUpId, status }),
      })
      if (!res.ok) throw new Error('Failed to update follow-up.')
      showMsg('success', `Follow-up marked ${status}.`)
      fetchLead()
    } catch (err: any) {
      showMsg('error', err?.message || 'Failed to update follow-up.')
    }
  }

  const handleConfirmFollowUpComplete = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!completingFollowUp || !completeOutcome.trim()) return
    setCompletingSaving(true)
    try {
      const res = await fetch(`/api/agent/leads/${leadId}/follow-ups`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          followUpId: completingFollowUp.id,
          status: 'COMPLETED',
          outcome: completeOutcome.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to complete follow-up.')
      setCompletingFollowUp(null)
      setCompleteOutcome('')
      showMsg('success', 'Follow-up completed & call note synced to Admin.')
      fetchLead()
    } catch (err: any) {
      showMsg('error', err?.message || 'Failed to complete follow-up.')
    } finally {
      setCompletingSaving(false)
    }
  }

  const handleAiMatchProperties = async () => {
    setAiMatching(true)
    try {
      const res = await fetch('/api/ai/match-properties', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-ai-portal': 'agent',
        },
        credentials: 'include',
        body: JSON.stringify({ leadId }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Failed to match properties.')
      const list = Array.isArray(data?.matches) ? data.matches : []
      setAiMatches(list)
      if (list.length === 0) {
        showMsg('error', 'No additional published properties matched this lead.')
      }
    } catch (err: any) {
      showMsg('error', err?.message || 'Unable to match properties.')
    } finally {
      setAiMatching(false)
    }
  }

  const handleRecommendProperty = async (prop: InventoryProperty) => {
    try {
      const res = await fetch(`/api/agent/leads/${leadId}/recommend-property`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ propertyId: prop.id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to recommend property.')
      showMsg('success', `Recommended "${prop.name}" to lead.`)
      fetchLead()
    } catch (err: any) {
      showMsg('error', err?.message || 'Failed to recommend property.')
    }
  }

  const handleUpdateInterestState = async (
    interestId: string,
    interestState: 'EXPLICIT_INTEREST' | 'NOT_INTERESTED' | 'AGENT_RECOMMENDED'
  ) => {
    try {
      const res = await fetch(`/api/agent/leads/${leadId}/recommend-property`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interestId, interestState }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update interest.')
      showMsg(
        'success',
        interestState === 'EXPLICIT_INTEREST'
          ? 'Marked as Explicit Interest (synced to Admin).'
          : interestState === 'NOT_INTERESTED'
          ? 'Marked as Not Interested (synced to Admin).'
          : 'Updated property interest.'
      )
      fetchLead()
    } catch (err: any) {
      showMsg('error', err?.message || 'Failed to update interest.')
    }
  }

  const handleUpdateInterestPipelineStatus = async (
    interestId: string,
    pipelineStatus: LeadStatus
  ) => {
    try {
      const res = await fetch(`/api/agent/leads/${leadId}/recommend-property`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interestId, pipelineStatus }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update property stage.')
      showMsg('success', `Property stage updated to ${LEAD_STATUS_META[pipelineStatus]?.label || pipelineStatus}.`)
      fetchLead()
    } catch (err: any) {
      showMsg('error', err?.message || 'Failed to update property stage.')
    }
  }

  const handleUploadDealDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setDealDocUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('category', 'document')
      const res = await fetch('/api/agent/properties/upload', {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Document upload failed.')
      }
      setDealDocs((prev) => [...prev, { name: data.originalFilename || file.name, url: data.url }])
      showMsg('success', `Uploaded "${file.name}".`)
    } catch (err: any) {
      showMsg('error', err?.message || 'Failed to upload document.')
    } finally {
      setDealDocUploading(false)
      e.target.value = ''
    }
  }

  const handleSubmitDeal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!dealPropId || !dealPrice) return
    if (dealDocs.length === 0) {
      showMsg('error', 'Please upload at least one supporting document (MOU / Reservation Agreement) before submitting.')
      return
    }
    setDealSubmitting(true)
    try {
      const res = await fetch(`/api/agent/leads/${leadId}/submit-deal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: dealPropId,
          actualSalePrice: Number(dealPrice),
          currency: dealCurrency,
          transactionDate: dealDate ? new Date(dealDate).toISOString() : undefined,
          notes: dealNotes.trim() || null,
          closingDocs: dealDocs,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to submit deal.')
      setShowDealModal(false)
      setDealDocs([])
      showMsg('success', 'Deal submitted for Admin verification & closure! Confirmation email sent to client.')
      fetchLead()
    } catch (err: any) {
      showMsg('error', err?.message || 'Failed to submit deal.')
    } finally {
      setDealSubmitting(false)
    }
  }

  if (loading || !lead) {
    return (
      <div className="p-8 max-w-6xl mx-auto text-xs text-slate-500">
        Loading assigned lead details...
      </div>
    )
  }

  const statusMeta = LEAD_STATUS_META[lead.status] || {
    label: lead.status,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  }

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      {lead.isDeleted && (
        <div className="px-4 py-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-900 text-xs font-medium flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">This lead was removed by Apex Administrator.</div>
            <div className="text-rose-800 mt-0.5">
              Editing and deal actions are disabled.
              {lead.deletedReason ? ` Reason: ${lead.deletedReason}` : ''}
            </div>
          </div>
        </div>
      )}

      {banner && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-medium ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white rounded-2xl border border-[#0B1320]/10 p-5 shadow-xs">
        <div className="space-y-1">
          <Link
            href="/agent/leads"
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#0B1320]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Assigned Leads</span>
          </Link>
          <div className="flex items-center gap-3 flex-wrap pt-1">
            <h1 className="text-2xl font-serif font-bold text-[#0B1320]">{lead.name}</h1>
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-[#0E2A47] font-semibold">
              {lead.leadRef}
            </span>
            <span className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full border font-semibold ${statusMeta.badgeClass}`}>
              {statusMeta.label}
            </span>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-600 pt-1">
            {lead.email && (
              <span className="flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-slate-400" /> {lead.email}
              </span>
            )}
            {lead.phone && (
              <span className="flex items-center gap-1 font-mono">
                <Phone className="w-3.5 h-3.5 text-slate-400" /> {lead.phone}
              </span>
            )}
            {lead.country && (
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" /> {lead.country}
              </span>
            )}
          </div>

          {(() => {
            const activeProp =
              lead.propertyInterests.find((pi) => pi.source === 'EXPLICIT_INTEREST')?.property ||
              lead.propertyInterests.find((pi) => pi.source !== 'NOT_INTERESTED')?.property ||
              lead.propertyInterests[0]?.property

            if (!activeProp && !lead.assignedSqft && !lead.commissionRatePerSqft) return null

            return (
              <div className="mt-2.5 inline-flex flex-wrap items-center gap-3 px-3 py-2 rounded-xl bg-sky-50/80 border border-sky-200 text-xs">
                {activeProp && (
                  <span className="font-semibold text-[#0B1320] flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-[#0E2A47]" />
                    <span>{activeProp.name}</span>
                  </span>
                )}
                {lead.assignedSqft && (
                  <span className="font-mono text-slate-700">
                    Area: <strong>{Number(lead.assignedSqft).toLocaleString()} sqft</strong>
                  </span>
                )}
                {lead.commissionStatus === 'PENDING_RATE_REVIEW' || !lead.commissionRatePerSqft ? (
                  <span className="font-mono text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                    Pending Admin Rate
                  </span>
                ) : (
                  <>
                    <span className="font-mono text-[#0E2A47]">
                      Rate:{' '}
                      <strong>
                        {formatCurrencyAmount(
                          Number(lead.commissionRatePerSqft),
                          lead.commissionCurrency || 'INR'
                        )}
                        /sqft
                      </strong>
                    </span>
                    {lead.estimatedCommission !== null && (
                      <span className="font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        Est. Commission:{' '}
                        {formatCurrencyAmount(
                          Number(lead.estimatedCommission),
                          lead.commissionCurrency || 'INR'
                        )}
                      </span>
                    )}
                  </>
                )}
              </div>
            )
          })()}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {lead.status === 'CONVERTED' ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono font-semibold">
              <Lock className="w-3.5 h-3.5" />
              <span>Converted (Admin Verified)</span>
            </div>
          ) : (
            <select
              value={lead.status}
              onChange={(e) => handleStatusSelect(e.target.value as LeadStatus)}
              className="bg-slate-50 border border-[#0B1320]/15 rounded-lg px-3 py-2 text-xs font-semibold text-[#0B1320]"
            >
              {AGENT_ALLOWED_LEAD_STATUSES.map((st) => (
                <option key={st} value={st}>
                  Status: {LEAD_STATUS_META[st].label}
                </option>
              ))}
            </select>
          )}

          {lead.status !== 'CONVERTED' && (
            <button
              onClick={() => setShowDealModal(true)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-400 text-emerald-950 text-xs font-semibold cursor-pointer"
            >
              <Award className="w-4 h-4 text-emerald-700" />
              <span>Submit Deal for Closure</span>
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Requirements + Original Enquiry + Property Recommendations */}
        <div className="lg:col-span-5 space-y-6">
          {/* Buying Requirements */}
          <form
            onSubmit={handleSaveRequirements}
            className="bg-white rounded-2xl border border-[#0B1320]/10 p-5 space-y-3 text-xs shadow-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-serif font-semibold text-[#0B1320]">
                Buying Requirements
              </h2>
              <button
                type="submit"
                disabled={savingReq}
                className="px-3 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-300 text-[#0E2A47] font-semibold cursor-pointer"
              >
                {savingReq ? 'Saving...' : 'Save Requirements'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-slate-500 block mb-1">Preferred Country</label>
                <input
                  type="text"
                  value={reqCountry}
                  onChange={(e) => setReqCountry(e.target.value)}
                  placeholder="e.g. Georgia, Thailand"
                  className="w-full bg-slate-50 border border-black/10 rounded-lg px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Property Category</label>
                <input
                  type="text"
                  value={reqCategory}
                  onChange={(e) => setReqCategory(e.target.value)}
                  placeholder="e.g. Luxury Villas"
                  className="w-full bg-slate-50 border border-black/10 rounded-lg px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Min Budget</label>
                <input
                  type="number"
                  value={reqBudgetMin}
                  onChange={(e) => setReqBudgetMin(e.target.value)}
                  className="w-full bg-slate-50 border border-black/10 rounded-lg px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Max Budget</label>
                <input
                  type="number"
                  value={reqBudgetMax}
                  onChange={(e) => setReqBudgetMax(e.target.value)}
                  className="w-full bg-slate-50 border border-black/10 rounded-lg px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Currency</label>
                <select
                  value={reqCurrency}
                  onChange={(e) => setReqCurrency(e.target.value)}
                  className="w-full bg-slate-50 border border-black/10 rounded-lg px-2.5 py-1.5"
                >
                  {SUPPORTED_CURRENCY_CODES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Bedrooms</label>
                <input
                  type="number"
                  value={reqBedrooms}
                  onChange={(e) => setReqBedrooms(e.target.value)}
                  className="w-full bg-slate-50 border border-black/10 rounded-lg px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Purchase Purpose</label>
                <input
                  type="text"
                  value={reqPurpose}
                  onChange={(e) => setReqPurpose(e.target.value)}
                  placeholder="Residence / Investment"
                  className="w-full bg-slate-50 border border-black/10 rounded-lg px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Preferred Contact</label>
                <input
                  type="text"
                  value={reqChannel}
                  onChange={(e) => setReqChannel(e.target.value)}
                  placeholder="WhatsApp / Email / Call"
                  className="w-full bg-slate-50 border border-black/10 rounded-lg px-2.5 py-1.5"
                />
              </div>
            </div>
            <div>
              <label className="text-slate-500 block mb-1">Additional Requirements</label>
              <textarea
                rows={2}
                value={reqSummary}
                onChange={(e) => setReqSummary(e.target.value)}
                className="w-full bg-slate-50 border border-black/10 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </form>

          {/* Original Enquiry */}
          <div className="bg-white rounded-2xl border border-[#0B1320]/10 p-5 space-y-3 text-xs shadow-xs">
            <h2 className="text-sm font-serif font-semibold text-[#0B1320]">
              Original Website Enquiries ({lead.enquiries.length})
            </h2>
            {lead.enquiries.length === 0 ? (
              <p className="text-slate-500">Manually created lead (no website enquiry attached).</p>
            ) : (
              lead.enquiries.map((enq) => (
                <div key={enq.id} className="rounded-xl bg-slate-50 border border-black/10 p-3 space-y-1">
                  <div className="flex justify-between font-mono text-[10px] text-slate-500">
                    <span>{enq.enquiryRef}</span>
                    <span>{new Date(enq.submittedAt).toLocaleString()}</span>
                  </div>
                  {enq.property && (
                    <div className="font-semibold text-[#0E2A47]">{enq.property.name}</div>
                  )}
                  <p className="text-slate-700 whitespace-pre-wrap">{enq.message || '—'}</p>
                </div>
              ))
            )}
          </div>

          {/* Property Recommendations */}
          <div className="bg-white rounded-2xl border border-[#0B1320]/10 p-5 space-y-3 text-xs shadow-xs">
            <h2 className="text-sm font-serif font-semibold text-[#0B1320] flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#0E2A47]" />
              <span>Properties & Recommendations ({lead.propertyInterests.length})</span>
            </h2>
            <div className="space-y-2">
              {[...lead.propertyInterests]
                .sort((a, b) => {
                  const rank = (s: string | null) =>
                    s === 'EXPLICIT_INTEREST' ? 0 : s === 'NOT_INTERESTED' ? 2 : 1
                  return rank(a.source) - rank(b.source)
                })
                .map((pi) => {
                const isExplicit = pi.source === 'EXPLICIT_INTEREST'
                const isNotInt = pi.source === 'NOT_INTERESTED'
                const propStage = (pi.pipelineStatus || 'NEW') as LeadStatus
                const isDealLocked = propStage === 'DEAL_SUBMITTED' || propStage === 'CONVERTED'
                const hasOpenDeal = lead.deals.some(
                  (d) => d.property.id === pi.property.id && d.status !== 'LOST'
                )
                return (
                  <div
                    key={pi.id}
                    className={`rounded-xl border p-3 space-y-2 ${
                      isExplicit
                        ? 'bg-emerald-50/70 border-emerald-300'
                        : isNotInt
                        ? 'bg-rose-50/50 border-rose-200 opacity-75'
                        : 'bg-slate-50 border-black/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className={`font-semibold text-[#0B1320] ${isNotInt ? 'line-through' : ''}`}>
                          {pi.property.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {pi.property.country?.name || ''} {pi.property.cityName ? `· ${pi.property.cityName}` : ''}{' '}
                          {pi.property.askingCurrency && pi.property.askingPriceNumeric
                            ? `· ${pi.property.askingCurrency} ${Number(pi.property.askingPriceNumeric).toLocaleString()}`
                            : ''}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded border shrink-0 ${
                          isExplicit
                            ? 'bg-emerald-100 border-emerald-300 text-emerald-900 font-semibold'
                            : isNotInt
                            ? 'bg-rose-100 border-rose-300 text-rose-800'
                            : 'bg-white border-black/10'
                        }`}
                      >
                        {isExplicit
                          ? 'Explicit Interest'
                          : isNotInt
                          ? 'Not Interested'
                          : pi.recommendedByAgent
                          ? 'Recommended'
                          : 'Enquired'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {!isExplicit && (
                          <button
                            type="button"
                            disabled={!!lead.isDeleted}
                            onClick={() => handleUpdateInterestState(pi.id, 'EXPLICIT_INTEREST')}
                            className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Set Explicit Interest
                          </button>
                        )}
                        {!isNotInt && (
                          <button
                            type="button"
                            disabled={!!lead.isDeleted}
                            onClick={() => handleUpdateInterestState(pi.id, 'NOT_INTERESTED')}
                            className="px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Mark Not Interested
                          </button>
                        )}
                        {!isNotInt && !hasOpenDeal && !lead.isDeleted && (
                          <button
                            type="button"
                            onClick={() => {
                              setDealPropId(pi.property.id)
                              if (pi.property.askingCurrency) setDealCurrency(pi.property.askingCurrency)
                              if (pi.property.askingPriceNumeric) setDealPrice(String(pi.property.askingPriceNumeric))
                              setShowDealModal(true)
                            }}
                            className="px-2 py-0.5 rounded bg-sky-50 hover:bg-sky-100 border border-sky-300 text-[#0E2A47] text-[10px] font-semibold cursor-pointer"
                          >
                            Submit Deal
                          </button>
                        )}
                      </div>
                      {!isNotInt && (
                        isDealLocked ? (
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-100 border border-emerald-300 text-emerald-900 font-semibold">
                            Stage: {LEAD_STATUS_META[propStage]?.label || propStage}
                          </span>
                        ) : (
                          <select
                            aria-label={`Stage for ${pi.property.name}`}
                            disabled={!!lead.isDeleted}
                            value={propStage}
                            onChange={(e) =>
                              handleUpdateInterestPipelineStatus(pi.id, e.target.value as LeadStatus)
                            }
                            className="px-2 py-0.5 rounded border border-black/15 bg-white text-[10px] font-mono text-[#0B1320] cursor-pointer disabled:opacity-50"
                          >
                            {AGENT_ALLOWED_LEAD_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                Stage: {LEAD_STATUS_META[st]?.label || st}
                              </option>
                            ))}
                          </select>
                        )
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="pt-2 border-t border-black/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleAiMatchProperties}
                  disabled={aiMatching || !!lead.isDeleted}
                  className={APEX_AI_BUTTON_CLASS}
                  style={APEX_AI_BUTTON_STYLE}
                >
                  <ApexAiLogoIcon size={15} />
                  <span>{aiMatching ? 'Matching...' : 'Apex AI — Match Properties'}</span>
                </button>
                {aiMatches.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAiMatches([])}
                    className="text-[11px] text-slate-500 hover:text-[#0B1320] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {aiMatches.length > 0 && (
                <div className="space-y-1.5 rounded-xl border border-[#D8D0C5] bg-[#FAF8F5] p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                    AI Recommended Matches ({aiMatches.length})
                  </p>
                  {aiMatches.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-start justify-between gap-2 rounded-lg border border-[#E7E1D8] bg-white p-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#0B1325] truncate">{m.name}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {[m.cityName, m.countryName].filter(Boolean).join(', ')} · {m.price || 'POA'}
                        </div>
                        <p className="text-[11px] text-[#334155] mt-0.5">{m.fitReason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleRecommendProperty({ id: m.id, name: m.name } as InventoryProperty)
                          setAiMatches((prev) => prev.filter((item) => item.id !== m.id))
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0B1325] text-white text-[11px] font-semibold shrink-0 cursor-pointer hover:bg-[#16223F]"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Recommend</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  placeholder="Search Apex property inventory to recommend..."
                  className="w-full bg-slate-50 border border-black/10 rounded-lg pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1.5 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                {invSearching ? (
                  <p className="text-[11px] text-slate-400">Searching inventory...</p>
                ) : (
                  invResults.slice(0, 6).map((prop) => (
                    <div
                      key={prop.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-black/5"
                    >
                      <div className="min-w-0">
                        <div className="font-medium truncate">{prop.name}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {prop.country?.name || prop.cityName || '—'} ·{' '}
                          {prop.askingCurrency || 'USD'}{' '}
                          {prop.askingPriceNumeric ? prop.askingPriceNumeric.toLocaleString() : 'POA'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRecommendProperty(prop)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-50 hover:bg-sky-100 border border-sky-300 text-[#0E2A47] font-semibold shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Recommend</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Active Property Discussion + Submitted Deals + Communications + Follow-ups */}
        <div className="lg:col-span-7 space-y-6">
          {/* Active Property Discussion (prioritized when buyer has an active property without a submitted/closed deal) */}
          {(() => {
            const activeDiscussionProps = [...lead.propertyInterests]
              .filter(
                (pi) =>
                  pi.source !== 'NOT_INTERESTED' &&
                  !lead.deals.some((d) => d.property.id === pi.property.id && d.status !== 'LOST')
              )
              .sort((a, b) =>
                a.source === 'EXPLICIT_INTEREST' ? -1 : b.source === 'EXPLICIT_INTEREST' ? 1 : 0
              )
            if (activeDiscussionProps.length === 0) return null
            const primary = activeDiscussionProps[0]
            const primaryStage = (primary.pipelineStatus || 'NEW') as LeadStatus
            return (
              <div className="bg-white rounded-2xl border border-sky-200 p-5 space-y-3 text-xs shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-serif font-semibold text-[#0E2A47] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-sky-600" />
                    <span>Active Property Discussion ({activeDiscussionProps.length})</span>
                  </h2>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-[#0E2A47] font-semibold">
                    {LEAD_STATUS_META[primaryStage]?.label || primaryStage}
                  </span>
                </div>
                {activeDiscussionProps.map((pi) => {
                  const st = (pi.pipelineStatus || 'NEW') as LeadStatus
                  return (
                    <div
                      key={pi.id}
                      className="rounded-xl bg-sky-50/50 border border-sky-200 p-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-semibold text-[#0B1320] flex items-center gap-2">
                          <span>{pi.property.name}</span>
                          {pi.source === 'EXPLICIT_INTEREST' && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 border border-emerald-300 text-emerald-900 text-[10px] font-mono">
                              Explicit Interest
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          Stage: <strong>{LEAD_STATUS_META[st]?.label || st}</strong>
                          {pi.property.askingCurrency && pi.property.askingPriceNumeric
                            ? ` · ${pi.property.askingCurrency} ${Number(pi.property.askingPriceNumeric).toLocaleString()}`
                            : ''}
                        </div>
                      </div>
                      {!lead.isDeleted && (
                        <button
                          type="button"
                          onClick={() => {
                            setDealPropId(pi.property.id)
                            if (pi.property.askingCurrency) setDealCurrency(pi.property.askingCurrency)
                            if (pi.property.askingPriceNumeric) setDealPrice(String(pi.property.askingPriceNumeric))
                            setShowDealModal(true)
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Submit Deal for {pi.property.name}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })()}

          {/* Submitted / Closed Deals */}
          {lead.deals.length > 0 && (
            <div className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-3 text-xs shadow-xs">
              <h2 className="text-sm font-serif font-semibold text-emerald-900 flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-600" />
                <span>Deal Submissions & Closures ({lead.deals.length})</span>
              </h2>
              {[...lead.deals]
                .sort((a, b) => {
                  const aNotInt = lead.propertyInterests.some(
                    (pi) => pi.property.id === a.property.id && pi.source === 'NOT_INTERESTED'
                  )
                  const bNotInt = lead.propertyInterests.some(
                    (pi) => pi.property.id === b.property.id && pi.source === 'NOT_INTERESTED'
                  )
                  return Number(aNotInt) - Number(bNotInt)
                })
                .map((d) => {
                  const isPropNotInterested = lead.propertyInterests.some(
                    (pi) => pi.property.id === d.property.id && pi.source === 'NOT_INTERESTED'
                  )
                  return (
                    <div
                      key={d.id}
                      className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${
                        isPropNotInterested && d.status !== 'COMPLETED'
                          ? 'bg-slate-50 border-slate-200 opacity-75'
                          : 'bg-emerald-50/60 border-emerald-200'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-[#0B1320]">{d.property.name}</span>
                          {isPropNotInterested && d.status !== 'COMPLETED' && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 border border-rose-200 text-rose-800 text-[10px] font-semibold">
                              Property Marked Not Interested
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-slate-600">
                          {d.dealRef} · {d.status === 'COMPLETED' ? 'Closed & Converted' : 'Submitted (Pending Admin Verification)'}
                        </div>
                      </div>
                      <div
                        className={`font-mono font-bold ${
                          isPropNotInterested && d.status !== 'COMPLETED'
                            ? 'text-slate-600'
                            : 'text-emerald-800'
                        }`}
                      >
                        {d.saleCurrency} {d.actualSalePrice ? Number(d.actualSalePrice).toLocaleString() : '—'}
                      </div>
                    </div>
                  )
                })}
            </div>
          )}

          {/* Communication & Interaction History */}
          <div className="relative bg-white rounded-2xl border border-[#0B1320]/10 p-5 space-y-4 text-xs shadow-xs">
            <h2 className="text-sm font-serif font-semibold text-[#0B1320]">
              Communication & Interaction History
            </h2>

            <div className="space-y-2 max-h-64 overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              {lead.communications.length === 0 ? (
                <p className="text-slate-500 py-4">No interactions recorded yet.</p>
              ) : (
                lead.communications.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-xl p-3 border space-y-1 ${
                      c.isInternalNote
                        ? 'bg-amber-50 border-amber-200'
                        : 'bg-slate-50 border-black/10'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                      <span className="font-semibold">
                        {c.isInternalNote ? 'PRIVATE INTERNAL NOTE' : `${c.direction} · ${c.channel}`}
                        {c.agent ? ` · ${c.agent.name}` : ''}
                      </span>
                      <span>{new Date(c.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-[#0B1320] whitespace-pre-wrap">{c.summary}</p>
                    {c.outcome && (
                      <div className="text-[11px] text-slate-600">
                        <span className="font-semibold">Outcome:</span> {c.outcome}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleRecordCommunication}
              className="rounded-xl bg-slate-50 border border-black/10 p-3.5 space-y-3"
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <select
                  value={commChannel}
                  onChange={(e) => {
                    const next = e.target.value as any
                    setCommChannel(next)
                    if (next === 'EMAIL' && !commInternal && lead.email) {
                      setCommSendEmail(true)
                    }
                  }}
                  className="bg-white border border-black/15 rounded-lg px-2.5 py-1.5"
                >
                  <option value="CALL">Phone Call</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="EMAIL">Email</option>
                  <option value="MEETING">Meeting</option>
                  <option value="OTHER">Other</option>
                </select>
                <select
                  value={commDirection}
                  onChange={(e) => setCommDirection(e.target.value as any)}
                  className="bg-white border border-black/15 rounded-lg px-2.5 py-1.5"
                >
                  <option value="OUTBOUND">Outbound</option>
                  <option value="INBOUND">Inbound</option>
                </select>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-black/15 rounded-lg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={commInternal}
                    onChange={(e) => setCommInternal(e.target.checked)}
                  />
                  <span>Private Note</span>
                </label>
              </div>

              {commChannel === 'EMAIL' && !commInternal && (
                <div className="rounded-lg bg-white border border-sky-200 p-3 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div className="bg-slate-50 rounded px-2.5 py-1.5 border border-black/5">
                      <span className="text-slate-400 font-semibold uppercase mr-1.5">From:</span>
                      <span className="text-[#0B1320] font-medium">
                        {agentName ? `${agentName} ` : ''}
                        {agentEmail ? `<${agentEmail}>` : 'Agent Portal'}
                      </span>
                    </div>
                    <div className="bg-slate-50 rounded px-2.5 py-1.5 border border-black/5">
                      <span className="text-slate-400 font-semibold uppercase mr-1.5">To:</span>
                      <span className="text-[#0B1320] font-medium">
                        {lead.email || 'No email on file'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
                        Email Template (Editable)
                      </label>
                      <select
                        value={commTemplateKey}
                        onChange={(e) => applyEmailTemplate(e.target.value)}
                        className="w-full bg-slate-50 border border-black/15 rounded-lg px-2.5 py-1.5 text-xs"
                      >
                        <option value="">-- Select a template (optional) --</option>
                        {EMAIL_TEMPLATES.map((tpl) => (
                          <option key={tpl.key} value={tpl.key}>
                            {tpl.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
                        Email Subject
                      </label>
                      <input
                        type="text"
                        value={commEmailSubject}
                        onChange={(e) => setCommEmailSubject(e.target.value)}
                        placeholder="e.g. Follow-Up regarding VR Sky Tower..."
                        className="w-full bg-slate-50 border border-black/15 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  {lead.email && (
                    <label className="inline-flex items-center gap-2 text-[11px] text-[#0E2A47] font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={commSendEmail}
                        onChange={(e) => setCommSendEmail(e.target.checked)}
                      />
                      <span>Send this email directly to {lead.email}</span>
                    </label>
                  )}
                </div>
              )}

              <ApexAiCrmChatbox
                mode="lead_followup"
                leadId={lead.id}
                panelClassName="fixed right-4 top-20 max-h-[calc(100dvh-11rem)] w-[360px] max-w-[calc(100vw-2rem)] min-[1600px]:absolute min-[1600px]:left-[calc(100%+1rem)] min-[1600px]:right-auto min-[1600px]:top-0 min-[1600px]:bottom-0 min-[1600px]:max-h-none min-[1600px]:w-[340px] z-40 flex flex-col overflow-hidden rounded-2xl border border-[#D8D0C5] bg-[#FAF8F5] shadow-2xl overscroll-contain"
                defaultChannel={
                  commChannel === 'WHATSAPP'
                    ? 'WHATSAPP'
                    : commChannel === 'CALL'
                      ? 'CALL_SCRIPT'
                      : 'EMAIL'
                }
                onInsert={(draft) => {
                  const mappedChannel =
                    draft.channel === 'CALL_SCRIPT'
                      ? 'CALL'
                      : draft.channel === 'WHATSAPP'
                        ? 'WHATSAPP'
                        : 'EMAIL'
                  setCommChannel(mappedChannel)
                  setCommInternal(false)
                  if (mappedChannel === 'EMAIL') {
                    setCommEmailSubject(draft.subject)
                    if (lead.email) setCommSendEmail(true)
                  }
                  setCommSummary(draft.message)
                  if (draft.suggestedNextStep && !fuTitle.trim()) {
                    setFuTitle(draft.suggestedNextStep)
                  }
                }}
              />

              <textarea
                rows={commChannel === 'EMAIL' && !commInternal ? 10 : 6}
                required
                value={commSummary}
                onChange={(e) => setCommSummary(e.target.value)}
                onWheel={(e) => {
                  const el = e.currentTarget
                  if (el.scrollHeight > el.clientHeight) {
                    e.stopPropagation()
                  }
                }}
                data-lenis-prevent
                placeholder={
                  commChannel === 'EMAIL' && !commInternal
                    ? 'Edit email body (include purpose, meeting time, and key details before sending)...'
                    : 'Write interaction summary (e.g., Spoke with buyer regarding VR Sky Tower...)'
                }
                className="w-full min-h-[160px] max-h-96 overflow-y-auto overscroll-contain resize-y bg-white border border-black/15 rounded-lg px-3 py-2"
              />
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={commOutcome}
                  onChange={(e) => setCommOutcome(e.target.value)}
                  placeholder="Outcome (optional)..."
                  className="flex-1 bg-white border border-black/15 rounded-lg px-3 py-1.5"
                />
                <button
                  type="submit"
                  disabled={commSending}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-500 text-[#0B1320] font-semibold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{commSending ? 'Saving...' : 'Record Interaction'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Follow-up Management */}
          <div className="bg-white rounded-2xl border border-[#0B1320]/10 p-5 space-y-4 text-xs shadow-xs">
            <h2 className="text-sm font-serif font-semibold text-[#0B1320] flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              <span>Follow-up Schedule ({lead.followUps.length})</span>
            </h2>

            <form
              onSubmit={handleScheduleFollowUp}
              className="rounded-xl bg-slate-50 border border-black/10 p-3.5 grid grid-cols-1 sm:grid-cols-4 gap-2"
            >
              <input
                type="text"
                required
                value={fuTitle}
                onChange={(e) => setFuTitle(e.target.value)}
                placeholder="Follow-up title..."
                className="sm:col-span-2 bg-white border border-black/15 rounded-lg px-2.5 py-1.5"
              />
              <select
                value={fuChannel}
                onChange={(e) => setFuChannel(e.target.value)}
                className="bg-white border border-black/15 rounded-lg px-2 py-1.5"
              >
                <option value="CALL">Call</option>
                <option value="EMAIL">Email</option>
                <option value="WHATSAPP">WhatsApp</option>
                <option value="MEETING">Meeting</option>
              </select>
              <input
                type="datetime-local"
                required
                value={fuDueAt}
                onChange={(e) => setFuDueAt(e.target.value)}
                className="bg-white border border-black/15 rounded-lg px-2 py-1.5"
              />
              <input
                type="text"
                value={fuNotes}
                onChange={(e) => setFuNotes(e.target.value)}
                placeholder="Discussion notes (optional)..."
                className="sm:col-span-3 bg-white border border-black/15 rounded-lg px-2.5 py-1.5"
              />
              <label className="inline-flex items-center gap-1.5 px-2 py-1.5 text-[11px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={fuReminder}
                  onChange={(e) => setFuReminder(e.target.checked)}
                />
                <span>Reminder</span>
              </label>
              <button
                type="submit"
                disabled={fuSaving}
                className="sm:col-span-4 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-500 text-[#0B1320] font-semibold cursor-pointer"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>{fuSaving ? 'Scheduling...' : 'Schedule Follow-up'}</span>
              </button>
            </form>

            <div className="space-y-2">
              {lead.followUps.map((fu) => {
                const isOverdue = fu.status === 'PENDING' && new Date(fu.dueAt) < new Date()
                return (
                  <div
                    key={fu.id}
                    className="rounded-xl bg-slate-50 border border-black/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-[#0B1320] flex items-center gap-2">
                        <span>{fu.title}</span>
                        {fu.status === 'COMPLETED' ? (
                          <span className="text-[10px] font-mono text-emerald-700 flex items-center gap-0.5">
                            <CheckCircle2 className="w-3 h-3" /> COMPLETED
                          </span>
                        ) : isOverdue ? (
                          <span className="text-[10px] font-mono text-rose-700 flex items-center gap-0.5">
                            <AlertTriangle className="w-3 h-3" /> OVERDUE
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono text-amber-700">
                            {fu.status}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {fu.channel} · {new Date(fu.dueAt).toLocaleString()}
                      </div>
                      {fu.notes && <div className="text-[11px] text-slate-600 mt-0.5">{fu.notes}</div>}
                    </div>
                    {fu.status === 'PENDING' && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleFollowUpStatus(fu.id, 'COMPLETED', fu.title)}
                          className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-medium cursor-pointer"
                        >
                          Complete
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFollowUpStatus(fu.id, 'CANCELLED')}
                          className="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 font-medium cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Big Property Explorer & Multi-Currency Budget Matcher */}
      <div className="bg-white rounded-2xl border border-[#0B1320]/10 p-6 space-y-4 text-xs shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-black/10">
          <div>
            <h2 className="text-base font-serif font-semibold text-[#0B1320] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0E2A47]" />
              <span>Property Explorer & Multi-Currency Budget Matcher</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Enter the buyer&apos;s budget in any currency (e.g. 80000 MYR) to match properties across all countries within tolerance (+20% default), inspect full details live on a call, and recommend directly.
            </p>
          </div>
          {invBudget && (
            <button
              type="button"
              onClick={() => {
                setInvBudget('')
                setInvSearch('')
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium self-start cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-5 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={invSearch}
              onChange={(e) => setInvSearch(e.target.value)}
              placeholder="Search by property name, city, or country..."
              className="w-full bg-slate-50 border border-black/10 rounded-lg pl-8 pr-3 py-2 text-xs"
            />
          </div>
          <div className="lg:col-span-3">
            <input
              type="number"
              min="0"
              value={invBudget}
              onChange={(e) => setInvBudget(e.target.value)}
              placeholder="Buyer Budget (e.g. 80000)"
              className="w-full bg-slate-50 border border-black/10 rounded-lg px-3 py-2 text-xs"
            />
          </div>
          <div className="lg:col-span-2">
            <select
              value={invBudgetCurrency}
              onChange={(e) => setInvBudgetCurrency(e.target.value)}
              className="w-full bg-slate-50 border border-black/10 rounded-lg px-2.5 py-2 text-xs font-mono"
            >
              {SUPPORTED_CURRENCY_CODES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <select
              value={invTolerancePct}
              onChange={(e) => setInvTolerancePct(e.target.value)}
              className="w-full bg-slate-50 border border-black/10 rounded-lg px-2.5 py-2 text-xs"
            >
              <option value="0">Exact (0%)</option>
              <option value="10">Up to +10%</option>
              <option value="20">Up to +20%</option>
              <option value="30">Up to +30%</option>
              <option value="50">Up to +50%</option>
            </select>
          </div>
        </div>

        {invSearching ? (
          <div className="py-8 text-center text-slate-400">
            Matching properties across international currencies...
          </div>
        ) : invResults.length === 0 ? (
          <div className="py-8 text-center text-slate-500 bg-slate-50 rounded-xl border border-black/5">
            No published properties matched this search / budget range. Try increasing tolerance or clearing the budget filter.
          </div>
        ) : (
          <div className="space-y-2">
            <div className="md:hidden text-[11px] font-mono text-slate-500">
              Swipe horizontally to browse {invResults.length} properties →
            </div>
            <div className="flex md:grid md:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4 overflow-x-auto md:overflow-visible snap-x snap-mandatory pb-2 md:pb-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              {invResults.map((prop) => {
                const alreadyRecommended = lead.propertyInterests.some(
                  (pi) => pi.property.id === prop.id
                )
                return (
                  <div
                    key={prop.id}
                    className="shrink-0 w-[82vw] sm:w-[300px] md:w-auto snap-start rounded-xl border border-black/10 bg-slate-50/60 overflow-hidden flex flex-col justify-between"
                  >
                  <div>
                    {prop.mainImage && (
                      <div className="h-32 w-full bg-slate-200 overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={prop.mainImage}
                          alt={prop.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-serif font-semibold text-[#0B1320]">
                            {prop.name}
                          </h3>
                          <p className="text-[11px] text-slate-500">
                            {prop.country?.name || '—'}
                            {prop.cityName ? ` · ${prop.cityName}` : ''}
                            {prop.type ? ` · ${prop.type}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="pt-1">
                        <div className="font-mono font-bold text-sm text-[#0E2A47]">
                          {prop.askingCurrency || 'USD'}{' '}
                          {prop.askingPriceNumeric
                            ? prop.askingPriceNumeric.toLocaleString()
                            : prop.price || 'POA'}
                        </div>
                        {prop.convertedPriceInBudgetCurrency !== null && prop.budgetCurrency && (
                          <div className="text-[11px] font-mono text-emerald-700 font-semibold">
                            ≈ {prop.budgetCurrency}{' '}
                            {prop.convertedPriceInBudgetCurrency.toLocaleString()}
                          </div>
                        )}
                      </div>

                      {prop.shortDescription && (
                        <p className="text-[11px] text-slate-600 line-clamp-2">
                          {prop.shortDescription}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-2 flex items-center gap-2 border-t border-black/5 bg-white">
                    <button
                      type="button"
                      onClick={() => setSelectedInventoryProp(prop)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B1320] font-semibold cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Details</span>
                    </button>
                    <button
                      type="button"
                      disabled={alreadyRecommended}
                      onClick={() => handleRecommendProperty(prop)}
                      className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                        alreadyRecommended
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800 cursor-default'
                          : 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-[#0E2A47]'
                      }`}
                    >
                      {alreadyRecommended ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Recommended</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Recommend</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )
            })}
            </div>
          </div>
        )}
      </div>

      {/* Property Quick-View Details Modal */}
      {selectedInventoryProp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto overscroll-contain"
          onClick={() => setSelectedInventoryProp(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-black/15 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto overscroll-contain p-6 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-start justify-between pb-3 border-b border-black/10">
              <div>
                <h3 className="text-lg font-serif font-semibold text-[#0B1320]">
                  {selectedInventoryProp.name}
                </h3>
                <p className="text-slate-500 mt-0.5">
                  {selectedInventoryProp.country?.name || ''}
                  {selectedInventoryProp.cityName ? ` · ${selectedInventoryProp.cityName}` : ''}
                  {selectedInventoryProp.locationLine ? ` · ${selectedInventoryProp.locationLine}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInventoryProp(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedInventoryProp.mainImage && (
              <div className="h-52 w-full rounded-xl overflow-hidden bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedInventoryProp.mainImage}
                  alt={selectedInventoryProp.name}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 rounded-xl p-3 border border-black/10">
              <div>
                <span className="text-[10px] uppercase text-slate-400 block">Asking Price</span>
                <span className="font-mono font-bold text-[#0E2A47]">
                  {selectedInventoryProp.askingCurrency || 'USD'}{' '}
                  {selectedInventoryProp.askingPriceNumeric
                    ? selectedInventoryProp.askingPriceNumeric.toLocaleString()
                    : selectedInventoryProp.price || 'POA'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-slate-400 block">Collection / Country</span>
                <span className="font-semibold text-[#0B1320]">
                  {selectedInventoryProp.country?.displayName || selectedInventoryProp.country?.name || 'Global'}
                  {selectedInventoryProp.country?.region ? ` (${selectedInventoryProp.country.region})` : ''}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-slate-400 block">Service Category</span>
                <span className="font-semibold text-[#0B1320]">
                  {selectedInventoryProp.type || 'Luxury Real Estate'}
                  {selectedInventoryProp.mandateType ? ` · ${selectedInventoryProp.mandateType.replaceAll('_', ' ')}` : ''}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-slate-400 block">Beds / Baths</span>
                <span className="font-semibold text-[#0B1320]">
                  {selectedInventoryProp.beds || '—'} / {selectedInventoryProp.baths || '—'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-slate-400 block">Area</span>
                <span className="font-semibold text-[#0B1320]">
                  {selectedInventoryProp.area || '—'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-slate-400 block">City / Location</span>
                <span className="font-semibold text-[#0B1320]">
                  {selectedInventoryProp.cityName || '—'}
                </span>
              </div>
            </div>

            {/* Live Daily Currency Converter */}
            {selectedInventoryProp.askingPriceNumeric && (
              <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0E2A47]">Live International Currency Converter</span>
                  <span className="text-[10px] font-mono text-slate-500">
                    Currency has been converted using today&apos;s international market value.
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                  <div className="bg-white rounded-lg border border-black/10 px-3 py-2">
                    <span className="text-[10px] uppercase text-slate-400 block">Original Price</span>
                    <span className="font-mono font-bold text-[#0B1320]">
                      {(selectedInventoryProp.askingCurrency || 'USD').toUpperCase()}{' '}
                      {selectedInventoryProp.askingPriceNumeric.toLocaleString()}
                    </span>
                  </div>
                  <div className="bg-white rounded-lg border border-black/10 px-3 py-1.5">
                    <span className="text-[10px] uppercase text-slate-400 block">Convert To</span>
                    <select
                      value={quickViewTargetCurrency}
                      onChange={(e) => setQuickViewTargetCurrency(e.target.value)}
                      className="w-full font-mono font-semibold text-[#0B1320] bg-transparent focus:outline-none"
                    >
                      {SUPPORTED_CURRENCY_CODES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="bg-white rounded-lg border border-emerald-200 px-3 py-2">
                    <span className="text-[10px] uppercase text-emerald-700 block">Converted Value</span>
                    <span className="font-mono font-bold text-emerald-800">
                      {(() => {
                        const fromCur = (selectedInventoryProp.askingCurrency || 'USD').toUpperCase()
                        const fromRate = liveFxRates[fromCur]
                        const toRate = liveFxRates[quickViewTargetCurrency]
                        if (!fromRate || !toRate) return 'Calculating...'
                        const converted = Math.round(
                          (selectedInventoryProp.askingPriceNumeric! * fromRate) / toRate
                        )
                        return `${quickViewTargetCurrency} ${converted.toLocaleString()}`
                      })()}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Project Location Map */}
            {(() => {
              const hasCoords =
                selectedInventoryProp.latitude !== null && selectedInventoryProp.longitude !== null
              const query = hasCoords
                ? `${selectedInventoryProp.latitude},${selectedInventoryProp.longitude}`
                : [
                    selectedInventoryProp.name,
                    selectedInventoryProp.cityName,
                    selectedInventoryProp.country?.name,
                  ]
                    .filter(Boolean)
                    .join(', ')
              const mapLink =
                selectedInventoryProp.mapUrl ||
                `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
              const embedSrc = `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=13&output=embed`

              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-[#0B1320] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#0E2A47]" />
                      <span>Project Location Map</span>
                    </h4>
                    <a
                      href={mapLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-semibold text-[#0E2A47] underline"
                    >
                      Open in Google Maps ↗
                    </a>
                  </div>
                  <div className="w-full h-44 rounded-xl overflow-hidden border border-black/10 bg-slate-100">
                    <iframe
                      title={`Map of ${selectedInventoryProp.name}`}
                      src={embedSrc}
                      className="w-full h-full border-0"
                      loading="lazy"
                    />
                  </div>
                </div>
              )
            })()}

            {(selectedInventoryProp.description || selectedInventoryProp.shortDescription) ? (
              <div className="space-y-1">
                <h4 className="font-semibold text-[#0B1320]">Full Property Overview</h4>
                <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {selectedInventoryProp.description || selectedInventoryProp.shortDescription}
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 italic">
                No editorial description added for this property yet.
              </p>
            )}

            {selectedInventoryProp.highlights && selectedInventoryProp.highlights.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="font-semibold text-[#0B1320]">Key Highlights</h4>
                <ul className="list-disc pl-5 space-y-1 text-slate-700">
                  {selectedInventoryProp.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-black/10">
              {selectedInventoryProp.country?.slug && selectedInventoryProp.slug ? (
                <Link
                  href={`/collection/${selectedInventoryProp.country.slug}/${selectedInventoryProp.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-lg border border-black/15 text-[#0E2A47] hover:bg-slate-50 font-medium inline-flex items-center gap-1"
                >
                  <span>Open Full Public Dossier ↗</span>
                </Link>
              ) : <span />}
              <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelectedInventoryProp(null)}
                className="px-4 py-2 rounded-lg border border-black/15 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  handleRecommendProperty(selectedInventoryProp)
                  setSelectedInventoryProp(null)
                }}
                className="px-4 py-2 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-500 text-[#0B1320] font-semibold cursor-pointer"
              >
                + Recommend to Buyer
              </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lost / Not Interested Reason Modal */}
      {pendingOutcomeStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white border border-black/15 rounded-2xl max-w-md w-full p-6 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-black/10">
              <h3 className="text-sm font-semibold">
                Reason for marking as {LEAD_STATUS_META[pendingOutcomeStatus].label}
              </h3>
              <button onClick={() => setPendingOutcomeStatus(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmOutcome} className="space-y-3">
              <div>
                <label className="text-slate-700 font-medium block mb-1">Reason *</label>
                <input
                  type="text"
                  required
                  value={outcomeReason}
                  onChange={(e) => setOutcomeReason(e.target.value)}
                  placeholder="e.g. Budget mismatch / Bought elsewhere / Unresponsive"
                  className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="text-slate-700 font-medium block mb-1">
                  Additional Explanation (Optional)
                </label>
                <textarea
                  rows={3}
                  value={outcomeNotes}
                  onChange={(e) => setOutcomeNotes(e.target.value)}
                  className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingOutcomeStatus(null)}
                  className="px-3 py-1.5 rounded-lg border border-black/15 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-rose-100 border border-rose-400 text-rose-950 font-semibold cursor-pointer"
                >
                  Confirm Outcome
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Follow-Up Completion Outcome Modal */}
      {completingFollowUp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white border border-black/15 rounded-2xl max-w-md w-full p-6 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-black/10">
              <div>
                <h3 className="text-sm font-semibold text-[#0B1320]">
                  Complete Follow-up: {completingFollowUp.title}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Write what happened during this call/follow-up so the Admin team can see the outcome.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompletingFollowUp(null)}
                className="cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmFollowUpComplete} className="space-y-3">
              <div>
                <label className="text-slate-700 font-medium block mb-1">
                  Call / Follow-up Summary Note *
                </label>
                <textarea
                  rows={4}
                  required
                  value={completeOutcome}
                  onChange={(e) => setCompleteOutcome(e.target.value)}
                  placeholder="e.g. Spoke with buyer for 15 mins; confirmed budget AED 4.8M and requested viewing for MILOS on Monday..."
                  className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCompletingFollowUp(null)}
                  className="px-3 py-1.5 rounded-lg border border-black/15 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={completingSaving}
                  className="px-4 py-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 border border-emerald-400 text-emerald-950 font-semibold cursor-pointer"
                >
                  {completingSaving ? 'Saving...' : 'Mark Completed & Sync Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Submit Deal for Closure Modal */}
      {showDealModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white border border-black/15 rounded-2xl max-w-lg w-full p-6 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-black/10">
              <div>
                <h3 className="text-sm font-semibold">Submit Deal for Closure</h3>
                <p className="text-[11px] text-slate-500">
                  Admin will verify and complete the sale via Close Deal & Mark as Sold.
                </p>
              </div>
              <button onClick={() => setShowDealModal(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitDeal} className="space-y-3">
              <div>
                <label className="text-slate-700 font-medium block mb-1">Purchased Property *</label>
                <select
                  required
                  value={dealPropId}
                  onChange={(e) => {
                    const id = e.target.value
                    setDealPropId(id)
                    const match =
                      lead.propertyInterests.find((pi) => pi.property.id === id)?.property ||
                      invResults.find((p) => p.id === id)
                    if (match?.askingCurrency) setDealCurrency(match.askingCurrency)
                    if (match?.askingPriceNumeric) setDealPrice(String(match.askingPriceNumeric))
                  }}
                  className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2"
                >
                  <option value="">Select property...</option>
                  {lead.propertyInterests.map((pi) => (
                    <option key={pi.property.id} value={pi.property.id}>
                      {pi.property.name} ({pi.property.askingCurrency || 'USD'})
                    </option>
                  ))}
                  {invResults
                    .filter((p) => !lead.propertyInterests.some((pi) => pi.property.id === p.id))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.askingCurrency || 'USD'})
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="text-slate-700 font-medium block mb-1">
                    Agreed Sale Price *
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={dealPrice}
                    onChange={(e) => setDealPrice(e.target.value)}
                    className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="text-slate-700 font-medium block mb-1">Currency *</label>
                  <select
                    value={dealCurrency}
                    onChange={(e) => setDealCurrency(e.target.value)}
                    className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2"
                  >
                    {SUPPORTED_CURRENCY_CODES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-700 font-medium block mb-1">Transaction Date</label>
                <input
                  type="date"
                  value={dealDate}
                  onChange={(e) => setDealDate(e.target.value)}
                  className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2"
                />
              </div>

              <div>
                <label className="text-slate-700 font-medium block mb-1">
                  Closing Documents (Mandatory — MOU / Reservation / ID) *
                </label>
                <div className="rounded-xl border border-dashed border-black/20 bg-slate-50 p-3 space-y-2">
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    disabled={dealDocUploading}
                    onChange={handleUploadDealDoc}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-sky-300 file:text-xs file:font-semibold file:bg-sky-50 file:text-[#0E2A47] hover:file:bg-sky-100 cursor-pointer"
                  />
                  {dealDocUploading && (
                    <p className="text-[11px] text-sky-700 font-medium">Uploading document to secure storage...</p>
                  )}
                  {dealDocs.length > 0 && (
                    <div className="space-y-1">
                      {dealDocs.map((doc, idx) => (
                        <div
                          key={`${doc.url}-${idx}`}
                          className="flex items-center justify-between bg-white border border-black/10 rounded-lg px-2.5 py-1.5"
                        >
                          <a
                            href={doc.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-medium text-[#0E2A47] underline truncate"
                          >
                            {doc.name}
                          </a>
                          <button
                            type="button"
                            onClick={() => setDealDocs((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-[11px] text-rose-600 hover:underline ml-2 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="text-slate-700 font-medium block mb-1">Closing Notes</label>
                <textarea
                  rows={3}
                  value={dealNotes}
                  onChange={(e) => setDealNotes(e.target.value)}
                  className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDealModal(false)}
                  className="px-4 py-2 rounded-lg border border-black/15 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={dealSubmitting}
                  className="px-4 py-2 rounded-lg bg-emerald-100 hover:bg-emerald-200 border border-emerald-500 text-emerald-950 font-semibold cursor-pointer"
                >
                  {dealSubmitting ? 'Submitting...' : 'Submit for Admin Verification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
