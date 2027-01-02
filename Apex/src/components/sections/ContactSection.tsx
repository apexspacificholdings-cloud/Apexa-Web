'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Check,
  ChevronDown,
  Search,
  ShieldCheck,
  ArrowUpRight,
  X,
} from 'lucide-react'
import {
  COUNTRIES,
  DEFAULT_COUNTRY,
  Country,
  parsePastedPhone,
  validatePhoneNumber,
  formatPhoneNumber,
} from '@/data/countries'
import { ShineBorder } from '@/components/ui/ShineBorder'
import { useTheme } from '@/components/providers/ThemeProvider'
import { cn } from '@/lib/utils'

export interface ContactSectionProps {
  isOpen?: boolean
  onClose?: () => void
}

export function ContactSection({ isOpen, onClose }: ContactSectionProps) {
  const { isLight } = useTheme()
  // Modal visibility state (click-to-open only)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const activeOpen = isOpen !== undefined ? isOpen : isModalOpen
  const pathname = usePathname()

  const [advisoryVideoUrl, setAdvisoryVideoUrl] = useState<string | null>(null)
  const [servicesList, setServicesList] = useState<string[]>(['General Enquiry'])
  const [cmsData, setCmsData] = useState<{
    contactEyebrow?: string | null
    contactHeading?: string | null
    contactDescription?: string | null
    contactFormHeading?: string | null
    contactFormSubtext?: string | null
    contactSuccessHeading?: string | null
    contactSuccessSubtext?: string | null
  } | null>(null)

  // Ensure modal closes on route change
  useEffect(() => {
    setIsModalOpen(false)
  }, [pathname])

  // Load dynamic advisory video, published service pillars & CMS copy when dialog opens
  useEffect(() => {
    if (!activeOpen) return
    let cancelled = false
    fetch('/api/public/homepage')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return
        setAdvisoryVideoUrl(data.advisoryVideoUrl || null)
        setCmsData({
          contactEyebrow: data.contactEyebrow,
          contactHeading: data.contactHeading,
          contactDescription: data.contactDescription,
          contactFormHeading: data.contactFormHeading,
          contactFormSubtext: data.contactFormSubtext,
          contactSuccessHeading: data.contactSuccessHeading,
          contactSuccessSubtext: data.contactSuccessSubtext,
        })
        if (Array.isArray(data.services) && data.services.length > 0) {
          const names = [...data.services.map((s: { name: string }) => s.name).filter(Boolean), 'General Enquiry']
          setServicesList(names)
          setSelectedService((prev) => (prev === 'General Enquiry' ? names[0] || 'General Enquiry' : prev))
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [activeOpen])

  // Form field states
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [selectedCountry, setSelectedCountry] = useState<Country>(DEFAULT_COUNTRY)
  const [phoneNumber, setPhoneNumber] = useState('')
  const [selectedService, setSelectedService] = useState('General Enquiry')
  const [message, setMessage] = useState('')
  const [consentGiven, setConsentGiven] = useState(false)
  const [honeypot, setHoneypot] = useState('')

  // UI state
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false)
  const [countrySearch, setCountrySearch] = useState('')
  const [isServiceDropdownOpen, setIsServiceDropdownOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submissionId, setSubmissionId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({})

  const countryDropdownRef = useRef<HTMLDivElement>(null)
  const serviceDropdownRef = useRef<HTMLDivElement>(null)
  const countrySearchInputRef = useRef<HTMLInputElement>(null)

  // Handle Close
  const handleClose = useCallback(() => {
    if (onClose) {
      onClose()
    } else {
      setIsModalOpen(false)
    }
    if (typeof window !== 'undefined' && window.location.hash === '#contact') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  }, [onClose])

  // Listen for open events ('open-contact') and Escape key
  useEffect(() => {
    const handleOpenEvent = () => {
      setIsModalOpen(true)
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeOpen) {
        handleClose()
      }
    }

    const handleCloseEvent = () => {
      setIsModalOpen(false)
    }

    const handleApexNavigate = (e: Event) => {
      const ce = e as CustomEvent<{ target: string }>
      if (ce.detail?.target && ce.detail.target !== 'contact' && ce.detail.target !== 'enquiry') {
        setIsModalOpen(false)
      }
    }

    window.addEventListener('open-contact', handleOpenEvent)
    window.addEventListener('close-contact', handleCloseEvent)
    window.addEventListener('apex-navigate', handleApexNavigate)
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('open-contact', handleOpenEvent)
      window.removeEventListener('close-contact', handleCloseEvent)
      window.removeEventListener('apex-navigate', handleApexNavigate)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [activeOpen, handleClose, isModalOpen])

  // Synchronize Lenis and Body Scroll when modal opens/closes
  useEffect(() => {
    const lenis = (window as unknown as { __lenis?: { stop: () => void; start: () => void } }).__lenis
    if (activeOpen) {
      if (lenis) lenis.stop()
      document.body.style.overflow = 'hidden'
    } else {
      if (lenis) lenis.start()
      document.body.style.overflow = ''
    }
    return () => {
      if (lenis) lenis.start()
      document.body.style.overflow = ''
    }
  }, [activeOpen])

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        countryDropdownRef.current &&
        !countryDropdownRef.current.contains(event.target as Node)
      ) {
        setIsCountryDropdownOpen(false)
      }
      if (
        serviceDropdownRef.current &&
        !serviceDropdownRef.current.contains(event.target as Node)
      ) {
        setIsServiceDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Focus search input when country dropdown opens
  useEffect(() => {
    if (isCountryDropdownOpen) {
      setTimeout(() => countrySearchInputRef.current?.focus(), 50)
    } else {
      setCountrySearch('')
    }
  }, [isCountryDropdownOpen])

  // Handle phone paste with auto-country detection
  const handlePhonePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const pastedText = e.clipboardData.getData('text')
    const { detectedCountry, nationalNumber } = parsePastedPhone(pastedText, selectedCountry)
    setSelectedCountry(detectedCountry)
    setPhoneNumber(formatPhoneNumber(nationalNumber))
    setValidationErrors((prev) => ({ ...prev, phone: '' }))
  }

  // Handle phone input change
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value
    if (rawVal.startsWith('+')) {
      const { detectedCountry, nationalNumber } = parsePastedPhone(rawVal, selectedCountry)
      setSelectedCountry(detectedCountry)
      setPhoneNumber(formatPhoneNumber(nationalNumber))
    } else {
      setPhoneNumber(formatPhoneNumber(rawVal))
    }
    if (validationErrors.phone) {
      setValidationErrors((prev) => ({ ...prev, phone: '' }))
    }
  }

  // Client-side validation
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {}

    if (!fullName.trim() || fullName.trim().length < 2) {
      errors.name = 'Please enter your full name (minimum 2 characters).'
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!email.trim() || !emailRegex.test(email.trim())) {
      errors.email = 'Please enter a valid email address.'
    }

    const phoneValidation = validatePhoneNumber(phoneNumber, selectedCountry)
    if (!phoneValidation.isValid) {
      errors.phone = phoneValidation.error || 'Please enter a valid phone number.'
    }

    if (!consentGiven) {
      errors.consent = 'Please provide consent to proceed with your enquiry.'
    }

    setValidationErrors(errors)
    return Object.keys(errors).length === 0
  }

  // Form submission
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)

    if (!validateForm()) {
      return
    }

    setLoading(true)

    try {
      const phoneValidation = validatePhoneNumber(phoneNumber, selectedCountry)
      const e164Phone = phoneValidation.e164 || `${selectedCountry.dialCode}${phoneNumber.replace(/\D/g, '')}`

      const payload = {
        name: fullName.trim(),
        phone: e164Phone,
        countryCode: selectedCountry.code,
        email: email.trim(),
        service: selectedService,
        message: message.trim(),
        consent: consentGiven,
        consentTimestamp: new Date().toISOString(),
        honeypot,
      }

      const response = await fetch('/api/enquiries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit enquiry. Please try again.')
      }

      setSubmissionId(data.enquiryId || 'APX-CONFIRMED')
      setSubmitted(true)
    } catch (err: any) {
      console.error('Enquiry submission error:', err)
      setFormError(err.message || 'An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Filter countries by search query
  const filteredCountries = COUNTRIES.filter(
    (c) =>
      c.name.toLowerCase().includes(countrySearch.toLowerCase()) ||
      c.dialCode.includes(countrySearch) ||
      c.code.toLowerCase().includes(countrySearch.toLowerCase())
  )

  return (
    <AnimatePresence>
      {activeOpen && (
        <motion.div
          id="contact"
          initial={{ y: '100%' }}
          animate={{ y: '0%' }}
          exit={{ y: '100%' }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          data-lenis-prevent="true"
          data-lenis-prevent-wheel="true"
          data-lenis-prevent-touch="true"
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          className={cn(
          "fixed inset-0 z-[100] w-full h-full min-h-[100dvh] max-h-[100dvh] flex flex-col overflow-hidden shadow-2xl transition-colors duration-300",
          isLight ? "bg-[#FBF9F6] text-[#0B1325]" : "bg-[#040810] text-[#F8FAFC]"
        )}
          aria-label="Private Enquiries"
          role="dialog"
          aria-modal="true"
        >
          {/* Background Video (Admin-managed via Homepage Content advisoryVideoUrl) */}
          <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none z-0">
            {advisoryVideoUrl && (
              <video
                src={advisoryVideoUrl}
                autoPlay
                loop
                muted
                playsInline
                preload="metadata"
                className="w-full h-full object-cover object-center"
              />
            )}
            {/* Subtle clean overlay without blur or heavy gradients */}
            <div className={cn(
              "absolute inset-0 pointer-events-none transition-colors duration-300",
              isLight ? "bg-[#FBF9F6]/85 backdrop-blur-[2px]" : "bg-black/40"
            )} />
          </div>

          {/* Sticky Top Navigation Bar with Close Button (Always visible during scrolling) */}
          <div className={cn(
            "sticky top-0 z-30 w-full backdrop-blur-md border-b shrink-0 transition-colors duration-300",
            isLight ? "bg-[#FBF9F6]/90 border-[#0B1325]/10" : "bg-[#040810]/80 border-white/10"
          )}>
            <div className="max-w-7xl mx-auto flex items-center justify-between px-5 sm:px-10 py-3 sm:py-4">
              <div className="flex items-center gap-3">
                <span className="font-serif text-xs sm:text-sm tracking-[0.25em] text-white uppercase font-light drop-shadow-md">
                  APEX PACIFIC HOLDINGS
                </span>
                <span className="hidden sm:inline-block font-mono text-[9px] tracking-[0.2em] text-[#7DD3FC] uppercase">
                  · PRIVATE ADVISORY &amp; ENQUIRIES
                </span>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className={cn(
                  "inline-flex items-center gap-2 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full border backdrop-blur-md transition-all text-[10px] sm:text-xs font-mono uppercase tracking-widest cursor-pointer active:scale-95",
                  isLight
                    ? "border-[#0B1325]/20 hover:border-[#0B1325] text-[#0B1325] bg-white/80 hover:bg-white shadow-sm"
                    : "border-white/20 hover:border-white text-white hover:text-sky-300 bg-black/40 hover:bg-black/70 shadow-lg"
                )}
                aria-label="Close Contact Modal"
              >
                <span>CLOSE</span>
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Main Scrollable Content Container with Native & Touch Momentum Scrolling */}
          <div
            data-lenis-prevent="true"
            data-lenis-prevent-wheel="true"
            data-lenis-prevent-touch="true"
            className="relative z-10 w-full flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-8 py-5 sm:py-8 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-white/20 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent"
            style={{
              WebkitOverflowScrolling: 'touch',
              touchAction: 'pan-y',
            }}
          >
            <div className="container-content max-w-4xl mx-auto pb-16 sm:pb-24 pb-[calc(env(safe-area-inset-bottom)+60px)]">
              {/* Header with centered monogram and title */}
              <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-9">
                {/* Apex Pacific Holdings Official Logo */}
                <div className="flex justify-center mb-3 sm:mb-4">
                  <div className={cn(
                    "relative w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border shadow-lg",
                    isLight ? "border-[#0B1325]/20 bg-white" : "border-[#242D42] bg-[#0D111C]"
                  )}>
                    <img
                      src="/apex_pacific_holdings_logo.svg"
                      alt="Apex Pacific Holdings"
                      className="w-full h-full object-cover scale-[1.08]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 mb-2.5">
                  <span className="w-8 h-px bg-sky-400/60" />
                  <span className="font-mono text-xs tracking-[0.25em] text-[#7DD3FC] uppercase font-medium">
                    {cmsData?.contactEyebrow || 'Private Enquiries'}
                  </span>
                  <span className="w-8 h-px bg-sky-400/60" />
                </div>

                <h2 className={cn(
                  "heading-display text-2xl sm:text-3xl md:text-4xl font-light mb-2 transition-colors",
                  isLight ? "text-[#0B1325]" : "text-white"
                )}>
                  {cmsData?.contactHeading || cmsData?.contactFormHeading || 'Register Your Interest'}
                </h2>
                <p className={cn(
                  "font-sans text-xs sm:text-sm font-light leading-relaxed transition-colors",
                  isLight ? "text-[#475569]" : "text-[#94A3B8]"
                )}>
                  {cmsData?.contactDescription || cmsData?.contactFormSubtext || 'Please enter your requirements below. Our advisory team will review your enquiry confidentially and respond with a curated dossier.'}
                </p>
              </div>

              {/* Form Container */}
              <div className="max-w-2xl mx-auto">
                <ShineBorder
                  staticBorderClassName={isLight ? 'border border-[#0B1325]/15' : 'border border-[#242D42]'}
                >
                <div className={cn(
                  "rounded-[inherit] p-5 sm:p-9 md:p-10 backdrop-blur-xl transition-colors duration-300",
                  isLight
                    ? "bg-white/95 shadow-[0_20px_50px_rgba(11,19,37,0.08)] text-[#0B1325]"
                    : "bg-[#0D111C] shadow-[0_25px_60px_rgba(0,0,0,0.6)]"
                )}>
                  {submitted ? (
                    /* Confirmed Success State */
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.5 }}
                      className="py-10 flex flex-col items-center text-center max-w-md mx-auto"
                    >
                      <div className={cn(
                        "w-16 h-16 rounded-full border flex items-center justify-center mb-6",
                        isLight
                          ? "border-[#0284C7]/40 bg-sky-500/10"
                          : "border-sky-400 bg-sky-400/10 shadow-[0_0_30px_rgba(56,189,248,0.25)]"
                      )}>
                        <Check size={28} className={isLight ? "text-[#0284C7]" : "text-[#7DD3FC]"} strokeWidth={2} />
                      </div>

                      <h3 className={cn(
                        "heading-display text-2xl sm:text-3xl mb-3",
                        isLight ? "text-[#0B1325]" : "text-white"
                      )}>
                        {cmsData?.contactSuccessHeading || 'Enquiry Received'}
                      </h3>

                      <p className={cn(
                        "font-light text-sm sm:text-base mb-6 leading-relaxed",
                        isLight ? "text-[#475569]" : "text-[#94A3B8]"
                      )}>
                        {cmsData?.contactSuccessSubtext || 'Thank you for registering your interest with Apex Pacific Holdings. Our team will review your requirements and follow up with a bespoke presentation.'}
                      </p>

                      {submissionId && (
                        <div className={cn(
                          "inline-flex items-center gap-2 px-4 py-2 rounded-lg border font-mono text-xs mb-8",
                          isLight
                            ? "bg-slate-100 border-slate-200 text-[#0B1325]"
                            : "bg-white/[0.04] border-white/10 text-white/70"
                        )}>
                          <span className={isLight ? "text-slate-500 uppercase" : "text-white/40 uppercase"}>Ref ID:</span>
                          <span className={isLight ? "text-[#0284C7] font-semibold" : "text-[#7DD3FC] font-semibold"}>{submissionId}</span>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSubmitted(false)
                            setFullName('')
                            setEmail('')
                            setPhoneNumber('')
                            setMessage('')
                            setConsentGiven(false)
                            setSubmissionId(null)
                          }}
                          className={cn(
                            "px-6 py-3 rounded-full border text-xs font-mono tracking-widest uppercase transition-colors cursor-pointer",
                            isLight
                              ? "border-[#0B1325]/30 hover:border-[#0B1325] text-[#0B1325] hover:bg-slate-100 font-semibold"
                              : "border-sky-400/40 hover:border-sky-300 text-white hover:bg-sky-400/10"
                          )}
                        >
                          Submit Another Enquiry
                        </button>
                        <button
                          type="button"
                          onClick={handleClose}
                          className={cn(
                            "px-6 py-3 rounded-full text-xs font-mono tracking-widest uppercase transition-colors cursor-pointer",
                            isLight
                              ? "bg-[#0B1325] hover:bg-slate-800 text-white font-semibold"
                              : "bg-white/10 hover:bg-white/20 text-white"
                          )}
                        >
                          Close Window
                        </button>
                      </div>
                    </motion.div>
                  ) : (
                    /* Enquiry Form */
                    <form onSubmit={handleSubmit} noValidate className="space-y-5">
                      {/* Honeypot field (hidden for anti-spam) */}
                      <input
                        type="text"
                        name="website_enquiry_hp"
                        value={honeypot}
                        onChange={(e) => setHoneypot(e.target.value)}
                        tabIndex={-1}
                        autoComplete="off"
                        className="sr-only"
                        aria-hidden="true"
                      />

                      {formError && (
                        <div className="p-4 rounded-lg bg-red-950/40 border border-red-500/30 text-red-200 text-xs">
                          {formError}
                        </div>
                      )}

                      {/* Full Name */}
                      <div>
                        <label htmlFor="fullName" className={cn("block text-xs font-mono tracking-wider uppercase mb-2", isLight ? "text-[#6B6661]" : "text-[#F8F6F2]")}>
                          Full Name <span className={isLight ? "text-[#0B1325]" : "text-[#D8DCE8]"}>*</span>
                        </label>
                        <input
                          id="fullName"
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => {
                            setFullName(e.target.value)
                            if (validationErrors.name) setValidationErrors((prev) => ({ ...prev, name: '' }))
                          }}
                          placeholder="Enter your name"
                          className={cn(
                            'w-full px-4 py-3 rounded-lg focus:outline-none transition-colors text-sm',
                            isLight
                              ? 'bg-[#FAF6F0] border text-[#0B1325] placeholder:text-[#6B6661]/60 focus:border-[#0B1325]'
                              : 'bg-[#F1F3F8] border text-[#050A1B] placeholder:text-[#64748B] focus:border-[#60A5FA]',
                            validationErrors.name ? 'border-red-500/60' : isLight ? 'border-[#0B1325]/20' : 'border-[#CBD5E1]'
                          )}
                        />
                        {validationErrors.name && (
                          <p className="mt-1.5 text-xs text-red-400">{validationErrors.name}</p>
                        )}
                      </div>

                      {/* Email Address */}
                      <div>
                        <label htmlFor="email" className={cn("block text-xs font-mono tracking-wider uppercase mb-2", isLight ? "text-[#6B6661]" : "text-[#F8F6F2]")}>
                          Email Address <span className={isLight ? "text-[#0B1325]" : "text-[#D8DCE8]"}>*</span>
                        </label>
                        <input
                          id="email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value)
                            if (validationErrors.email) setValidationErrors((prev) => ({ ...prev, email: '' }))
                          }}
                          placeholder="name@example.com"
                          className={cn(
                            'w-full px-4 py-3 rounded-lg focus:outline-none transition-colors text-sm',
                            isLight
                              ? 'bg-[#FAF6F0] border text-[#0B1325] placeholder:text-[#6B6661]/60 focus:border-[#0B1325]'
                              : 'bg-[#F1F3F8] border text-[#050A1B] placeholder:text-[#64748B] focus:border-[#60A5FA]',
                            validationErrors.email ? 'border-red-500/60' : isLight ? 'border-[#0B1325]/20' : 'border-[#CBD5E1]'
                          )}
                        />
                        {validationErrors.email && (
                          <p className="mt-1.5 text-xs text-red-400">{validationErrors.email}</p>
                        )}
                      </div>

                      {/* Phone Input with Country Selector */}
                      <div>
                        <label htmlFor="phoneNumber" className={cn("block text-xs font-mono tracking-wider uppercase mb-2", isLight ? "text-[#6B6661]" : "text-[#F8F6F2]")}>
                          Contact Phone Number <span className={isLight ? "text-[#0B1325]" : "text-[#D8DCE8]"}>*</span>
                        </label>
                        <div className={cn(
                          "relative flex rounded-lg transition-colors",
                          isLight
                            ? 'border border-[#0B1325]/20 bg-[#FAF6F0] focus-within:border-[#0B1325]'
                            : 'border border-[#CBD5E1] bg-[#F1F3F8] focus-within:border-[#60A5FA]',
                          validationErrors.phone ? 'border-red-500/60' : ''
                        )}>
                          {/* Country trigger button */}
                          <button
                            type="button"
                            onClick={() => setIsCountryDropdownOpen(!isCountryDropdownOpen)}
                            className={cn(
                              "flex items-center gap-1.5 px-3.5 py-3 text-sm transition-colors shrink-0",
                              isLight
                                ? "border-r border-[#0B1325]/15 text-[#0B1325] hover:bg-[#0B1325]/5"
                                : "border-r border-[#CBD5E1] text-[#050A1B] hover:bg-[#050A1B]/5"
                            )}
                          >
                            <span className="text-base">{selectedCountry.flag}</span>
                            <span className={cn("font-mono text-xs", isLight ? "text-[#0B1325]/80" : "text-[#050A1B]")}>{selectedCountry.dialCode}</span>
                            <ChevronDown size={14} className={isLight ? "text-[#0B1325]/60" : "text-[#050A1B]"} />
                          </button>

                          {/* Number input */}
                          <input
                            id="phoneNumber"
                            type="tel"
                            required
                            value={phoneNumber}
                            onChange={handlePhoneChange}
                            onPaste={handlePhonePaste}
                            placeholder="Phone number"
                            className={cn(
                              "w-full px-4 py-3 bg-transparent text-sm focus:outline-none",
                              isLight ? "text-[#0B1325] placeholder-[#6B6661]/60" : "text-[#050A1B] placeholder-[#64748B]"
                            )}
                          />

                          {/* Country dropdown */}
                          {isCountryDropdownOpen && (
                            <div
                              ref={countryDropdownRef}
                              className={cn(
                                "absolute left-0 top-full mt-2 w-72 max-h-60 overflow-y-auto rounded-lg shadow-2xl z-50 p-2 border",
                                isLight ? "bg-[#FAF6F0] border-[#0B1325]/20 text-[#0B1325]" : "bg-[#0D111C] border-[#242D42] text-[#F8F6F2]"
                              )}
                            >
                              <div className="relative mb-2">
                                <Search size={14} className={cn("absolute left-2.5 top-1/2 -translate-y-1/2", isLight ? "text-[#6B6661]" : "text-[#94A3B8]")} />
                                <input
                                  ref={countrySearchInputRef}
                                  type="text"
                                  value={countrySearch}
                                  onChange={(e) => setCountrySearch(e.target.value)}
                                  placeholder="Search country..."
                                  className={cn(
                                    "w-full pl-8 pr-3 py-1.5 rounded focus:outline-none text-xs",
                                    isLight
                                      ? 'bg-white border border-[#0B1325]/20 text-[#0B1325] placeholder:text-[#6B6661]/60 focus:border-[#0B1325]'
                                      : 'bg-[#F1F3F8] border border-[#CBD5E1] text-[#050A1B] placeholder:text-[#64748B] focus:border-[#60A5FA]'
                                  )}
                                />
                              </div>
                              <div className="space-y-0.5">
                                {filteredCountries.map((c) => (
                                  <button
                                    key={c.code}
                                    type="button"
                                    onClick={() => {
                                      setSelectedCountry(c)
                                      setIsCountryDropdownOpen(false)
                                    }}
                                    className={cn(
                                      "w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs text-left transition-colors",
                                      isLight
                                        ? "text-[#0B1325] hover:bg-[#0B1325]/10"
                                        : "text-[#CBD5E1] hover:bg-white/10 hover:text-white"
                                    )}
                                  >
                                    <span className="flex items-center gap-2 truncate">
                                      <span>{c.flag}</span>
                                      <span className="truncate">{c.name}</span>
                                    </span>
                                    <span className={cn("font-mono shrink-0", isLight ? "text-[#6B6661]" : "text-[#64748B]")}>{c.dialCode}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                        {validationErrors.phone && (
                          <p className="mt-1.5 text-xs text-red-400">{validationErrors.phone}</p>
                        )}
                      </div>

                      {/* Service Interest Dropdown */}
                      <div className="relative" ref={serviceDropdownRef}>
                        <label htmlFor="service-interest-button" className={cn("block text-xs font-mono tracking-wider uppercase mb-2", isLight ? "text-[#6B6661]" : "text-[#F8F6F2]")}>
                          Interest Category
                        </label>
                        <button
                          id="service-interest-button"
                          type="button"
                          onClick={() => setIsServiceDropdownOpen(!isServiceDropdownOpen)}
                          className={cn(
                            "w-full flex items-center justify-between px-4 py-3 rounded-lg transition-colors text-sm",
                            isLight
                              ? 'bg-[#FAF6F0] border border-[#0B1325]/20 text-[#0B1325] hover:border-[#0B1325]/40'
                              : 'bg-[#F1F3F8] border border-[#CBD5E1] text-[#050A1B] hover:border-[#60A5FA]'
                          )}
                        >
                          <span>{selectedService}</span>
                          <ChevronDown size={14} className={isLight ? "text-[#0B1325]/60" : "text-[#050A1B]"} />
                        </button>

                        {isServiceDropdownOpen && (
                          <div className={cn(
                            "absolute left-0 right-0 top-full mt-2 rounded-lg shadow-2xl z-50 p-1.5 border",
                            isLight ? "bg-[#FAF6F0] border-[#0B1325]/20 text-[#0B1325]" : "bg-[#0D111C] border-[#242D42] text-[#F8F6F2]"
                          )}>
                            {servicesList.map((srv) => (
                              <button
                                key={srv}
                                type="button"
                                onClick={() => {
                                  setSelectedService(srv)
                                  setIsServiceDropdownOpen(false)
                                }}
                                className={cn(
                                  'w-full text-left px-3.5 py-2.5 rounded text-xs transition-colors',
                                  selectedService === srv
                                    ? isLight
                                      ? 'bg-[#0B1325]/10 text-[#0B1325] font-semibold'
                                      : 'bg-sky-400/20 text-[#7DD3FC] font-medium'
                                    : isLight
                                    ? 'text-[#0B1325] hover:bg-[#0B1325]/5'
                                    : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                                )}
                              >
                                {srv}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Message */}
                      <div>
                        <label htmlFor="message" className={cn("block text-xs font-mono tracking-wider uppercase mb-2", isLight ? "text-[#6B6661]" : "text-[#F8F6F2]")}>
                          Enquiry Details (Optional)
                        </label>
                        <textarea
                          id="message"
                          rows={4}
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          placeholder="Tell us about your property requirements, desired destinations, or timeframe..."
                          className={cn(
                            "w-full px-4 py-3 rounded-lg focus:outline-none transition-colors resize-none text-sm",
                            isLight
                              ? 'bg-[#FAF6F0] border border-[#0B1325]/20 text-[#0B1325] placeholder:text-[#6B6661]/60 focus:border-[#0B1325]'
                              : 'bg-[#F1F3F8] border border-[#CBD5E1] text-[#050A1B] placeholder:text-[#64748B] focus:border-[#60A5FA]'
                          )}
                        />
                      </div>

                      {/* Consent Checkbox */}
                      <div className="pt-2">
                        <label className="flex items-start gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={consentGiven}
                            onChange={(e) => {
                              setConsentGiven(e.target.checked)
                              if (validationErrors.consent) setValidationErrors((prev) => ({ ...prev, consent: '' }))
                            }}
                            className={cn(
                              "mt-1 h-4 w-4 rounded transition-colors",
                              isLight
                                ? "border-[#0B1325]/30 bg-[#FAF6F0] text-[#0B1325] focus:ring-[#0B1325]"
                                : "border-[#242D42] bg-[#141A29] text-[#D8DCE8] focus:ring-0"
                            )}
                          />
                          <span className={cn("text-xs leading-relaxed", isLight ? "text-[#6B6661]" : "text-[#F8F6F2]")}>
                            I confirm that I am at least 18 years of age and consent to Apex Pacific Holdings processing my enquiry confidentially in accordance with our{' '}
                            <Link href="/privacy-policy" className={cn("hover:underline font-medium", isLight ? "text-[#0B1325]" : "text-[#D8DCE8]")}>
                              Privacy Policy
                            </Link>
                            . We strictly protect your privacy and never sell personal data.
                          </span>
                        </label>
                        {validationErrors.consent && (
                          <p className="mt-1.5 text-xs text-red-400">{validationErrors.consent}</p>
                        )}
                      </div>

                      {/* Submit button */}
                      <button
                        type="submit"
                        disabled={loading}
                        className={cn(
                          "w-full py-4 rounded-full font-sans font-semibold text-xs tracking-[0.2em] uppercase transition-all duration-300 disabled:opacity-50 mt-4 cursor-pointer",
                          isLight
                            ? "bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/25 shadow-md hover:shadow-lg"
                            : "bg-[#D8DCE8] hover:bg-[#E8EBF2] text-[#050A1B] border border-[#D8DCE8] shadow-[0_12px_30px_rgba(0,0,0,0.45)]"
                        )}
                      >
                        {loading ? 'Submitting Enquiry...' : 'Submit Private Enquiry'}
                      </button>
                    </form>
                  )}
                </div>
                </ShineBorder>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
