'use client'

import React, { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, ChevronDown, Search, ShieldCheck, ArrowRight, Building, KeyRound, Sparkles } from 'lucide-react'
import {
  COUNTRIES,
  DEFAULT_COUNTRY,
  Country,
  parsePastedPhone,
  validatePhoneNumber,
  formatPhoneNumber,
} from '@/data/countries'
import { useTheme } from '@/components/providers/ThemeProvider'
import { themeTokens } from '@/lib/theme'
import { cn } from '@/lib/utils'

export type MandateMode = 'LIST_PROPERTY' | 'ACQUIRE_RESIDENCE'

export function PrivateListingMandate() {
  const { isLight } = useTheme()
  const [mandateMode, setMandateMode] = useState<MandateMode>('LIST_PROPERTY')

  // Form Fields: Exactly Name, Phone with Country Code, Email, and default UNCHECKED consent
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [selectedCountry, setSelectedCountry] = useState<Country>(DEFAULT_COUNTRY)
  const [consentGiven, setConsentGiven] = useState<boolean>(false) // STRICT: default unchecked

  // Dropdown & UI States
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false)
  const [countrySearch, setCountrySearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submissionRef, setSubmissionRef] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const countryDropdownRef = useRef<HTMLDivElement>(null)
  const countrySearchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        countryDropdownRef.current &&
        !countryDropdownRef.current.contains(event.target as Node)
      ) {
        setIsCountryDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (isCountryDropdownOpen) {
      setTimeout(() => countrySearchInputRef.current?.focus(), 50)
    } else {
      setCountrySearch('')
    }
  }, [isCountryDropdownOpen])

  const filteredCountries = COUNTRIES.filter(
    (c) =>
      c.name.toLowerCase().includes(countrySearch.toLowerCase()) ||
      c.dialCode.includes(countrySearch) ||
      c.code.toLowerCase().includes(countrySearch.toLowerCase())
  )

  const handlePhonePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const pastedText = e.clipboardData.getData('text')
    const { detectedCountry, nationalNumber } = parsePastedPhone(pastedText, selectedCountry)
    setSelectedCountry(detectedCountry)
    setPhoneNumber(formatPhoneNumber(nationalNumber))
    if (fieldErrors.phone) {
      setFieldErrors((prev) => ({ ...prev, phone: '' }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    const errors: Record<string, string> = {}
    if (!fullName.trim() || fullName.trim().length < 2) {
      errors.name = 'Please provide your full name (minimum 2 characters).'
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!email.trim() || !emailRegex.test(email.trim())) {
      errors.email = 'Please provide a valid email address.'
    }

    const phoneValidation = validatePhoneNumber(phoneNumber, selectedCountry)
    if (!phoneValidation.isValid) {
      errors.phone = phoneValidation.error || 'Please provide a valid phone number with country code.'
    }

    if (!consentGiven) {
      errors.consent = 'Please confirm statutory consent to allow our advisory team to contact you.'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})
    setLoading(true)

    try {
      const fullInternationalPhone = `${selectedCountry.dialCode}${phoneNumber.replace(/\D/g, '')}`
      const isListing = mandateMode === 'LIST_PROPERTY'

      const response = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: fullInternationalPhone,
          country: selectedCountry.name,
          service: isListing ? 'Commercial Properties' : 'Luxury Villas',
          subject: isListing
            ? 'Private Mandate: List Property with Apex Pacific Holdings'
            : 'Private Mandate: Luxury Acquisition & Portfolio Dossier',
          message: isListing
            ? `Private Property Listing Mandate inquiry submitted by ${fullName.trim()}. Owner wishes to list/market premier real estate through Apex Pacific Holdings.`
            : `Private Acquisition Mandate inquiry submitted by ${fullName.trim()}. Buyer requesting private off-market portfolio and floor plans.`,
          source: 'WEBSITE_PRIVATE_MANDATE',
          consent: true,
        }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit mandate. Please try again.')
      }

      setSubmissionRef(data.enquiryId || 'APX-CONFIRMED')
      setSubmitted(true)
    } catch (err: any) {
      setErrorMessage(err.message || 'A network error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      aria-label="Private Client Mandate & Listing Inquiries"
      className={cn(
        "relative w-full py-12 sm:py-16 px-5 sm:px-8 lg:px-12 border-b transition-colors duration-300",
        isLight
          ? "bg-[#FBF9F6] border-[#0B1325]/10 text-[#0B1325]"
          : "bg-[#040810] border-white/10 text-[#F8FAFC]"
      )}
    >
      <div className="max-w-7xl mx-auto">
        <div
          className={cn(
            "relative rounded-2xl p-6 sm:p-10 lg:p-12 overflow-hidden border transition-all duration-300 shadow-sm",
            isLight
              ? "bg-white border-[#0B1325]/10"
              : "bg-white/[0.02] border-white/10 backdrop-blur-sm"
          )}
        >
          {/* Subtle Ambient Decorative Glow */}
          <div
            className="absolute top-0 right-0 w-[400px] h-[300px] pointer-events-none rounded-full opacity-40 blur-3xl -mr-20 -mt-20"
            style={{
              background: isLight
                ? 'radial-gradient(circle, rgba(197, 168, 128, 0.18) 0%, transparent 70%)'
                : 'radial-gradient(circle, rgba(56, 189, 248, 0.12) 0%, transparent 70%)',
            }}
          />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            
            {/* LEFT COLUMN: Editorial Trust Anchor & Why Choose Apex */}
            <div className="lg:col-span-5 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-mono tracking-[0.2em] uppercase font-semibold transition-colors">
                <Sparkles size={12} className={isLight ? "text-[#C5A880]" : "text-sky-400"} />
                <span className={isLight ? "text-[#0B1325]/70" : "text-sky-300"}>
                  Private Client Desk
                </span>
              </div>

              <h3 className={cn(
                "font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight leading-[1.18]",
                isLight ? "text-[#0B1325]" : "text-white"
              )}>
                {mandateMode === 'LIST_PROPERTY'
                  ? 'Represent Your Asset to Qualified Global Buyers'
                  : 'Access Off-Market Residences & Investment Dossiers'}
              </h3>

              <p className={cn(
                "font-sans text-xs sm:text-sm font-light leading-relaxed",
                isLight ? "text-[#1D263B]/75" : "text-slate-300"
              )}>
                {mandateMode === 'LIST_PROPERTY'
                  ? 'Apex Pacific Holdings discreetly markets prime residential and commercial real estate to an exclusive international network of family offices, institutional capital, and private buyers across UAE, Europe, Asia, and Australia.'
                  : 'Receive verified floor plans, private price schedules, and confidential off-market allocations across Dubai, Phuket, Langkawi, Sydney, and Tbilisi before public launch.'}
              </p>

              {/* Trust Badges */}
              <div className="grid grid-cols-2 gap-3 pt-2 text-[11px] sm:text-xs font-sans">
                <div className={cn(
                  "p-3 rounded-xl border flex items-start gap-2.5 transition-colors",
                  isLight ? "bg-[#FBF9F6] border-[#0B1325]/08 text-[#0B1325]" : "bg-white/[0.03] border-white/08 text-slate-200"
                )}>
                  <ShieldCheck size={16} className={isLight ? "text-[#0B1325] shrink-0 mt-0.5" : "text-sky-400 shrink-0 mt-0.5"} />
                  <div>
                    <span className="font-medium block leading-tight">Strict NDA Discretion</span>
                    <span className={cn("text-[10px] block mt-0.5", isLight ? "text-[#6B6661]" : "text-slate-400")}>
                      Zero public exposure without prior authorization
                    </span>
                  </div>
                </div>

                <div className={cn(
                  "p-3 rounded-xl border flex items-start gap-2.5 transition-colors",
                  isLight ? "bg-[#FBF9F6] border-[#0B1325]/08 text-[#0B1325]" : "bg-white/[0.03] border-white/08 text-slate-200"
                )}>
                  <KeyRound size={16} className={isLight ? "text-[#0B1325] shrink-0 mt-0.5" : "text-sky-400 shrink-0 mt-0.5"} />
                  <div>
                    <span className="font-medium block leading-tight">Senior Advisory</span>
                    <span className={cn("text-[10px] block mt-0.5", isLight ? "text-[#6B6661]" : "text-slate-400")}>
                      Direct assignment to a Mandate Director
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Minimal 3-Field Lead Capture Form */}
            <div className="lg:col-span-7">
              <div className={cn(
                "rounded-xl p-5 sm:p-7 border shadow-sm transition-all duration-300",
                isLight
                  ? "bg-[#FBF9F6] border-[#0B1325]/12"
                  : "bg-[#070E1C] border-white/12"
              )}>
                {/* Mandate Mode Selector Tabs */}
                <div className="flex items-center gap-2 mb-6 p-1 rounded-lg border bg-black/[0.02] dark:bg-white/[0.02] border-black/5 dark:border-white/5">
                  <button
                    type="button"
                    onClick={() => {
                      setMandateMode('LIST_PROPERTY')
                      setSubmitted(false)
                      setErrorMessage(null)
                    }}
                    className={cn(
                      "flex-1 py-2 sm:py-2.5 px-3 rounded-md text-xs font-mono tracking-wider uppercase transition-all duration-200 flex items-center justify-center gap-1.5",
                      mandateMode === 'LIST_PROPERTY'
                        ? isLight
                          ? "bg-white text-[#0B1325] shadow-sm font-semibold border border-[#0B1325]/10"
                          : "bg-white/10 text-white font-semibold shadow-sm border border-white/10"
                        : isLight
                          ? "text-[#6B6661] hover:text-[#0B1325]"
                          : "text-slate-400 hover:text-white"
                    )}
                  >
                    <Building size={13} />
                    <span>List a Property</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMandateMode('ACQUIRE_RESIDENCE')
                      setSubmitted(false)
                      setErrorMessage(null)
                    }}
                    className={cn(
                      "flex-1 py-2 sm:py-2.5 px-3 rounded-md text-xs font-mono tracking-wider uppercase transition-all duration-200 flex items-center justify-center gap-1.5",
                      mandateMode === 'ACQUIRE_RESIDENCE'
                        ? isLight
                          ? "bg-white text-[#0B1325] shadow-sm font-semibold border border-[#0B1325]/10"
                          : "bg-white/10 text-white font-semibold shadow-sm border border-white/10"
                        : isLight
                          ? "text-[#6B6661] hover:text-[#0B1325]"
                          : "text-slate-400 hover:text-white"
                    )}
                  >
                    <KeyRound size={13} />
                    <span>Acquire Residence</span>
                  </button>
                </div>

                {submitted ? (
                  /* Success State */
                  <div className="py-8 px-4 text-center space-y-4">
                    <div className={cn(
                      "w-12 h-12 rounded-full mx-auto flex items-center justify-center border",
                      isLight
                        ? "bg-[#0B1325] text-white border-[#0B1325]"
                        : "bg-sky-400/20 text-sky-300 border-sky-400/40"
                    )}>
                      <Check size={24} />
                    </div>
                    <h4 className={cn(
                      "font-serif text-xl sm:text-2xl font-normal",
                      isLight ? "text-[#0B1325]" : "text-white"
                    )}>
                      Mandate Securely Dispatched
                    </h4>
                    <p className={cn(
                      "text-xs sm:text-sm max-w-md mx-auto leading-relaxed",
                      isLight ? "text-[#1D263B]/70" : "text-slate-300"
                    )}>
                      Thank you, <span className="font-semibold">{fullName}</span>. Your inquiry reference is{' '}
                      <span className="font-mono font-bold tracking-wider">{submissionRef}</span>.
                      A designated Senior Advisory Director will reach out to you within 24 business hours.
                    </p>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSubmitted(false)
                          setFullName('')
                          setEmail('')
                          setPhoneNumber('')
                          setConsentGiven(false)
                          setSubmissionRef(null)
                        }}
                        className={cn(
                          "text-xs font-mono tracking-wider uppercase underline underline-offset-4 transition-colors",
                          isLight ? "text-[#0B1325] hover:opacity-75" : "text-sky-300 hover:text-white"
                        )}
                      >
                        Submit another mandate inquiry &rarr;
                      </button>
                    </div>
                  </div>
                ) : (
                  /* 3-Field Minimal Form */
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {errorMessage && (
                      <div className="p-3 rounded-lg text-xs font-sans bg-rose-500/10 border border-rose-500/20 text-rose-500 dark:text-rose-400">
                        {errorMessage}
                      </div>
                    )}

                    {/* Field 1: Full Name */}
                    <div>
                      <label className={cn(
                        "block text-[11px] font-mono uppercase tracking-wider mb-1.5 font-medium",
                        isLight ? "text-[#0B1325]" : "text-slate-300"
                      )}>
                        Full Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Alexander Vance"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value)
                          if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: '' }))
                        }}
                        className={cn(
                          "w-full h-11 px-3.5 rounded-lg text-xs font-sans transition-all duration-200 outline-none border",
                          isLight
                            ? "bg-white border-[#0B1325]/15 text-[#0B1325] focus:border-[#0B1325] focus:ring-1 focus:ring-[#0B1325]"
                            : "bg-white/[0.04] border-white/15 text-white focus:border-sky-400 focus:ring-1 focus:ring-sky-400",
                          fieldErrors.name && "border-rose-500 focus:border-rose-500 focus:ring-rose-500"
                        )}
                      />
                      {fieldErrors.name && (
                        <p className="mt-1 text-[11px] text-rose-500 font-sans">{fieldErrors.name}</p>
                      )}
                    </div>

                    {/* Field 2 & 3: Country Code Phone + Email side-by-side */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Phone with Country Code */}
                      <div>
                        <label className={cn(
                          "block text-[11px] font-mono uppercase tracking-wider mb-1.5 font-medium",
                          isLight ? "text-[#0B1325]" : "text-slate-300"
                        )}>
                          Phone / WhatsApp <span className="text-rose-500">*</span>
                        </label>
                        <div className="flex gap-2">
                          {/* Country Code Picker */}
                          <div className="relative shrink-0" ref={countryDropdownRef}>
                            <button
                              type="button"
                              onClick={() => setIsCountryDropdownOpen(!isCountryDropdownOpen)}
                              className={cn(
                                "h-11 px-2.5 rounded-lg text-xs font-mono flex items-center gap-1.5 border transition-all duration-200 outline-none",
                                isLight
                                  ? "bg-white border-[#0B1325]/15 text-[#0B1325] hover:bg-neutral-50"
                                  : "bg-white/[0.04] border-white/15 text-white hover:bg-white/[0.08]"
                              )}
                            >
                              <span className="text-base leading-none">{selectedCountry.flag}</span>
                              <span className="font-medium text-[11px]">{selectedCountry.dialCode}</span>
                              <ChevronDown size={11} className="opacity-60" />
                            </button>

                            {/* Dropdown Menu */}
                            <AnimatePresence>
                              {isCountryDropdownOpen && (
                                <motion.div
                                  initial={{ opacity: 0, y: 5 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: 5 }}
                                  transition={{ duration: 0.15 }}
                                  className={cn(
                                    "absolute top-full left-0 mt-1.5 w-64 max-h-56 overflow-y-auto rounded-xl p-2 shadow-2xl border z-50",
                                    isLight
                                      ? "bg-white border-[#0B1325]/15 text-[#0B1325]"
                                      : "bg-[#0B1528] border-white/20 text-white"
                                  )}
                                >
                                  {/* Country Search */}
                                  <div className="relative mb-2">
                                    <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 opacity-40" />
                                    <input
                                      ref={countrySearchInputRef}
                                      type="text"
                                      placeholder="Search country / dial code..."
                                      value={countrySearch}
                                      onChange={(e) => setCountrySearch(e.target.value)}
                                      className={cn(
                                        "w-full h-8 pl-8 pr-2 rounded-lg text-[11px] outline-none border",
                                        isLight
                                          ? "bg-neutral-50 border-neutral-200 text-[#0B1325]"
                                          : "bg-white/[0.06] border-white/10 text-white"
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
                                          if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: '' }))
                                        }}
                                        className={cn(
                                          "w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between transition-colors",
                                          isLight ? "hover:bg-neutral-100" : "hover:bg-white/[0.08]",
                                          selectedCountry.code === c.code && (isLight ? "bg-neutral-100 font-semibold" : "bg-white/10 font-semibold")
                                        )}
                                      >
                                        <span className="flex items-center gap-2 truncate">
                                          <span>{c.flag}</span>
                                          <span className="truncate">{c.name}</span>
                                        </span>
                                        <span className="font-mono text-[11px] opacity-70 shrink-0 ml-2">{c.dialCode}</span>
                                      </button>
                                    ))}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>

                          {/* National Phone Input */}
                          <input
                            type="tel"
                            placeholder="Phone number"
                            value={phoneNumber}
                            onPaste={handlePhonePaste}
                            onChange={(e) => {
                              setPhoneNumber(formatPhoneNumber(e.target.value))
                              if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: '' }))
                            }}
                            className={cn(
                              "w-full h-11 px-3.5 rounded-lg text-xs font-mono transition-all duration-200 outline-none border",
                              isLight
                                ? "bg-white border-[#0B1325]/15 text-[#0B1325] focus:border-[#0B1325] focus:ring-1 focus:ring-[#0B1325]"
                                : "bg-white/[0.04] border-white/15 text-white focus:border-sky-400 focus:ring-1 focus:ring-sky-400",
                              fieldErrors.phone && "border-rose-500 focus:border-rose-500 focus:ring-rose-500"
                            )}
                          />
                        </div>
                        {fieldErrors.phone && (
                          <p className="mt-1 text-[11px] text-rose-500 font-sans">{fieldErrors.phone}</p>
                        )}
                      </div>

                      {/* Field 3: Private Email */}
                      <div>
                        <label className={cn(
                          "block text-[11px] font-mono uppercase tracking-wider mb-1.5 font-medium",
                          isLight ? "text-[#0B1325]" : "text-slate-300"
                        )}>
                          Private Email <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="email"
                          placeholder="client@investment.com"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value)
                            if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }))
                          }}
                          className={cn(
                            "w-full h-11 px-3.5 rounded-lg text-xs font-sans transition-all duration-200 outline-none border",
                            isLight
                              ? "bg-white border-[#0B1325]/15 text-[#0B1325] focus:border-[#0B1325] focus:ring-1 focus:ring-[#0B1325]"
                              : "bg-white/[0.04] border-white/15 text-white focus:border-sky-400 focus:ring-1 focus:ring-sky-400",
                            fieldErrors.email && "border-rose-500 focus:border-rose-500 focus:ring-rose-500"
                          )}
                        />
                        {fieldErrors.email && (
                          <p className="mt-1 text-[11px] text-rose-500 font-sans">{fieldErrors.email}</p>
                        )}
                      </div>
                    </div>

                    {/* Statutory Consent Checkbox: STRICTLY UNCHECKED BY DEFAULT */}
                    <div className="pt-2">
                      <label className="flex items-start gap-2.5 cursor-pointer select-none group">
                        <div className="relative flex items-center justify-center shrink-0 mt-0.5">
                          <input
                            type="checkbox"
                            checked={consentGiven}
                            onChange={(e) => {
                              setConsentGiven(e.target.checked)
                              if (fieldErrors.consent) setFieldErrors((prev) => ({ ...prev, consent: '' }))
                            }}
                            className="sr-only"
                          />
                          <div
                            className={cn(
                              "w-4 h-4 rounded border transition-all duration-200 flex items-center justify-center",
                              consentGiven
                                ? isLight
                                  ? "bg-[#0B1325] border-[#0B1325] text-white"
                                  : "bg-sky-400 border-sky-400 text-[#040810]"
                                : isLight
                                  ? "border-[#0B1325]/30 bg-white group-hover:border-[#0B1325]"
                                  : "border-white/30 bg-white/[0.04] group-hover:border-white/60",
                              fieldErrors.consent && "border-rose-500"
                            )}
                          >
                            {consentGiven && <Check size={11} strokeWidth={3} />}
                          </div>
                        </div>
                        <span className={cn(
                          "text-[11px] sm:text-[11.5px] leading-snug font-sans",
                          isLight ? "text-[#1D263B]/70" : "text-slate-300"
                        )}>
                          I authorize Apex Pacific Holdings to privately contact me regarding this mandate in accordance with statutory privacy and data protection standards.
                        </span>
                      </label>
                      {fieldErrors.consent && (
                        <p className="mt-1 text-[11px] text-rose-500 font-sans pl-6.5">{fieldErrors.consent}</p>
                      )}
                    </div>

                    {/* Submit Action */}
                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={loading}
                        className={cn(
                          "w-full h-11 px-6 rounded-lg text-xs font-mono uppercase tracking-[0.18em] transition-all duration-300 flex items-center justify-center gap-2 shadow-sm font-semibold",
                          isLight
                            ? "bg-[#0B1325] hover:bg-[#1D263B] text-white disabled:opacity-50"
                            : "bg-white hover:bg-neutral-100 text-[#040810] disabled:opacity-50"
                        )}
                      >
                        {loading ? (
                          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <>
                            <span>
                              {mandateMode === 'LIST_PROPERTY'
                                ? 'Submit Listing Mandate'
                                : 'Request Private Acquisition Dossier'}
                            </span>
                            <ArrowRight size={13} />
                          </>
                        )}
                      </button>
                    </div>

                    <p className={cn(
                      "text-[10px] text-center font-sans tracking-wide pt-1",
                      isLight ? "text-[#6B6661]" : "text-slate-400"
                    )}>
                      Confidential Advisory · Direct Senior Assignment · No Third-Party Data Sharing
                    </p>
                  </form>
                )}
              </div>
            </div>

          </div>
        </div>
      </div>
    </section>
  )
}
