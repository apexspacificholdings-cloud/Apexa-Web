'use client'

import React, { useState, useRef } from 'react'
import Image from 'next/image'
import {
  User,
  Mail,
  Phone,
  Building,
  MapPin,
  Lock,
  Camera,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  RefreshCw,
  Eye,
  EyeOff,
  Copy,
  Calendar,
  Clock,
  KeyRound,
} from 'lucide-react'
import AgentLayoutShell from './AgentLayoutShell'

interface AgentProfileData {
  id: string
  agentCode: string
  name: string
  email: string
  phone: string
  verificationStatus: string
  agencyName: string | null
  locationCity: string | null
  photoUrl: string | null
  defaultCommissionPct: number
  createdAt: string
  passwordUpdatedAt: string | null
}

interface AgentProfileClientProps {
  agent: AgentProfileData
}

export default function AgentProfileClient({ agent: initialAgent }: AgentProfileClientProps) {
  const [agent, setAgent] = useState<AgentProfileData>(initialAgent)
  const [name, setName] = useState(initialAgent.name || '')
  const [phone, setPhone] = useState(initialAgent.phone || '')
  const [agencyName, setAgencyName] = useState(initialAgent.agencyName || '')
  const [locationCity, setLocationCity] = useState(initialAgent.locationCity || '')
  const [photoUrl, setPhotoUrl] = useState(initialAgent.photoUrl || '')

  // State for profile save
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [photoUploading, setPhotoUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // State for password change
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const [copiedCode, setCopiedCode] = useState(false)

  function handleCopyCode() {
    navigator.clipboard.writeText(agent.agentCode)
    setCopiedCode(true)
    setTimeout(() => setCopiedCode(false), 2000)
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setPhotoUploading(true)
    setProfileError(null)

    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('documentType', 'photo')

      const res = await fetch('/api/agent/kyc/upload', {
        method: 'POST',
        body: formData,
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to upload headshot photo.')
      }

      setPhotoUrl(data.url)

      // Also persist to profile
      await fetch('/api/agent/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoUrl: data.url }),
      })

      setAgent((prev) => ({ ...prev, photoUrl: data.url }))
      setProfileSuccess('Profile headshot updated successfully.')
      setTimeout(() => setProfileSuccess(null), 3000)
    } catch (err: any) {
      setProfileError(err.message || 'Error uploading headshot.')
    } finally {
      setPhotoUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault()
    setProfileSaving(true)
    setProfileError(null)
    setProfileSuccess(null)

    try {
      const res = await fetch('/api/agent/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          agencyName: agencyName.trim(),
          locationCity: locationCity.trim(),
          photoUrl: photoUrl.trim() || null,
        }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update profile details.')
      }

      setAgent((prev) => ({
        ...prev,
        ...data.agent,
      }))
      setProfileSuccess('Profile details updated successfully.')
      setTimeout(() => setProfileSuccess(null), 4000)
    } catch (err: any) {
      setProfileError(err.message || 'Error updating profile.')
    } finally {
      setProfileSaving(false)
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault()
    setPasswordSaving(true)
    setPasswordError(null)
    setPasswordSuccess(null)

    if (newPassword.length < 8) {
      setPasswordError('New password must contain at least 8 characters.')
      setPasswordSaving(false)
      return
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.')
      setPasswordSaving(false)
      return
    }

    try {
      const res = await fetch('/api/agent/profile/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to change password.')
      }

      setPasswordSuccess('Password changed successfully. Your account is secured.')
      setAgent((prev) => ({
        ...prev,
        passwordUpdatedAt: data.passwordUpdatedAt || new Date().toISOString(),
      }))
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setTimeout(() => setPasswordSuccess(null), 5000)
    } catch (err: any) {
      setPasswordError(err.message || 'Failed to change password.')
    } finally {
      setPasswordSaving(false)
    }
  }

  const isVerified = agent.verificationStatus === 'VERIFIED'

  return (
    <AgentLayoutShell agent={agent}>
      <div className="p-4 sm:p-8 max-w-5xl mx-auto space-y-8 text-[#0B1320]">
        {/* Header */}
        <div className="border-b border-[#0B1320]/10 pb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <User className="w-6 h-6 text-[#0B1320]/70" />
              <h1 className="text-2xl sm:text-3xl font-serif text-[#0B1320]">
                Agent Profile & Security
              </h1>
            </div>
            <p className="text-xs text-[#0B1320]/60 mt-1">
              Manage your personal identification, agency affiliation, and secure access credentials.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyCode}
              className="px-3 py-1.5 rounded-lg border border-[#0B1320]/15 bg-white text-xs font-mono font-medium hover:bg-slate-50 transition flex items-center gap-1.5 shadow-sm"
              title="Copy Agent ID"
            >
              <span className="text-[#0B1320]/50 font-sans">Agent ID:</span>
              <span className="text-[#D4AF37] font-bold">{agent.agentCode}</span>
              <Copy className="w-3.5 h-3.5 text-[#0B1320]/50" />
            </button>
            {copiedCode && (
              <span className="text-[10px] text-emerald-700 font-semibold animate-in fade-in">
                Copied
              </span>
            )}
          </div>
        </div>

        {/* 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Profile Card & Identification Metadata */}
          <div className="space-y-6">
            {/* Avatar & Brand Card */}
            <div className="bg-white rounded-2xl border border-[#0B1320]/10 shadow-sm p-6 text-center space-y-4">
              <div className="relative w-28 h-28 mx-auto">
                <div className="w-full h-full rounded-full bg-slate-100 border-2 border-[#D4AF37] overflow-hidden flex items-center justify-center relative shadow-inner">
                  {photoUrl ? (
                    <Image
                      src={photoUrl}
                      alt={agent.name}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <User className="w-12 h-12 text-[#0B1320]/30" />
                  )}
                </div>

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handlePhotoUpload}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={photoUploading}
                  className="absolute bottom-0 right-0 p-2 rounded-full bg-[#0B1320] text-white hover:bg-[#0B1320]/90 transition shadow-md"
                  title="Upload Headshot"
                >
                  {photoUploading ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <div>
                <h3 className="font-serif font-semibold text-lg text-[#0B1320]">{agent.name}</h3>
                <div className="text-xs text-[#0B1320]/60 font-mono mt-0.5">{agent.agentCode}</div>
                <div className="mt-2">
                  {isVerified ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      Verified Broker
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300">
                      Compliance Pending
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#0B1320]/10 text-left space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#0B1320]/70">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Calendar className="w-3.5 h-3.5 text-[#0B1320]/40" />
                    Member Since:
                  </span>
                  <span className="font-mono text-[#0B1320]">
                    {new Date(agent.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[#0B1320]/70">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Clock className="w-3.5 h-3.5 text-[#0B1320]/40" />
                    Password Changed:
                  </span>
                  <span className="font-mono text-[#0B1320]">
                    {agent.passwordUpdatedAt
                      ? new Date(agent.passwordUpdatedAt).toLocaleDateString()
                      : 'Initial Provision'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[#0B1320]/70">
                  <span className="flex items-center gap-1.5 font-medium">
                    Default Commission:
                  </span>
                  <span className="font-mono font-semibold text-emerald-700">
                    {agent.defaultCommissionPct}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right 2 Columns: Information Forms */}
          <div className="lg:col-span-2 space-y-6">
            {/* Card 1: Personal & Agency Info */}
            <div className="bg-white rounded-2xl border border-[#0B1320]/10 shadow-sm p-6 sm:p-8 space-y-5">
              <div className="border-b border-[#0B1320]/10 pb-3 flex items-center justify-between">
                <div>
                  <h3 className="font-serif font-semibold text-base text-[#0B1320]">
                    Personal & Brokerage Credentials
                  </h3>
                  <p className="text-xs text-[#0B1320]/50 mt-0.5">
                    Update your contact details and operating brokerage affiliation.
                  </p>
                </div>
              </div>

              {profileError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{profileError}</span>
                </div>
              )}

              {profileSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{profileSuccess}</span>
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1.5">
                      Full Legal Name *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-xs text-[#0B1320] focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                      />
                      <User className="w-3.5 h-3.5 absolute left-3 top-3 text-[#0B1320]/40" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1.5">
                      Registered Email (Locked)
                    </label>
                    <div className="relative">
                      <input
                        type="email"
                        disabled
                        value={agent.email}
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-[#0B1320]/10 bg-slate-50 text-xs text-[#0B1320]/50 cursor-not-allowed font-mono"
                      />
                      <Mail className="w-3.5 h-3.5 absolute left-3 top-3 text-[#0B1320]/40" />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1.5">
                      Direct Mobile / Phone *
                    </label>
                    <div className="relative">
                      <input
                        type="tel"
                        required
                        placeholder="+971 50 123 4567"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-xs text-[#0B1320] focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                      />
                      <Phone className="w-3.5 h-3.5 absolute left-3 top-3 text-[#0B1320]/40" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1.5">
                      Primary Operating City
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="e.g. Dubai, UAE"
                        value={locationCity}
                        onChange={(e) => setLocationCity(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-xs text-[#0B1320] focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                      />
                      <MapPin className="w-3.5 h-3.5 absolute left-3 top-3 text-[#0B1320]/40" />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1.5">
                    Agency / Brokerage Firm Name
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="e.g. Coldwell Banker / Knight Frank / Independent"
                      value={agencyName}
                      onChange={(e) => setAgencyName(e.target.value)}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-xs text-[#0B1320] focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                    />
                    <Building className="w-3.5 h-3.5 absolute left-3 top-3 text-[#0B1320]/40" />
                  </div>
                </div>

                <div className="pt-2 text-right">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition shadow-sm disabled:opacity-50"
                  >
                    {profileSaving ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Saving Profile...
                      </>
                    ) : (
                      'Save Changes'
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Card 2: Password Management */}
            <div className="bg-white rounded-2xl border border-[#0B1320]/10 shadow-sm p-6 sm:p-8 space-y-5">
              <div className="border-b border-[#0B1320]/10 pb-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-sky-800" />
                  <h3 className="font-serif font-semibold text-base text-[#0B1320]">
                    Change Portal Password
                  </h3>
                </div>
                <p className="text-xs text-[#0B1320]/50 mt-0.5">
                  Update your authentication credentials. Your temporary provisioned password can be replaced here.
                </p>
              </div>

              {passwordError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{passwordError}</span>
                </div>
              )}

              {passwordSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{passwordSuccess}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1.5">
                    Current Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrent ? 'text' : 'password'}
                      required
                      placeholder="Enter current or temporary password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-xs text-[#0B1320] focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                    />
                    <Lock className="w-3.5 h-3.5 absolute left-3 top-3 text-[#0B1320]/40" />
                    <button
                      type="button"
                      onClick={() => setShowCurrent(!showCurrent)}
                      className="absolute right-3 top-2.5 text-[#0B1320]/40 hover:text-[#0B1320]"
                    >
                      {showCurrent ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1.5">
                      New Password (min 8 chars) *
                    </label>
                    <div className="relative">
                      <input
                        type={showNew ? 'text' : 'password'}
                        required
                        minLength={8}
                        placeholder="Choose new password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-xs text-[#0B1320] focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                      />
                      <Lock className="w-3.5 h-3.5 absolute left-3 top-3 text-[#0B1320]/40" />
                      <button
                        type="button"
                        onClick={() => setShowNew(!showNew)}
                        className="absolute right-3 top-2.5 text-[#0B1320]/40 hover:text-[#0B1320]"
                      >
                        {showNew ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1.5">
                      Confirm New Password *
                    </label>
                    <div className="relative">
                      <input
                        type={showNew ? 'text' : 'password'}
                        required
                        minLength={8}
                        placeholder="Re-enter new password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-xs text-[#0B1320] focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                      />
                      <Lock className="w-3.5 h-3.5 absolute left-3 top-3 text-[#0B1320]/40" />
                    </div>
                  </div>
                </div>

                <div className="pt-2 text-right">
                  <button
                    type="submit"
                    disabled={passwordSaving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-950 text-white text-xs font-medium hover:bg-sky-900 transition shadow-sm disabled:opacity-50"
                  >
                    {passwordSaving ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Updating Password...
                      </>
                    ) : (
                      'Update Password'
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </AgentLayoutShell>
  )
}
