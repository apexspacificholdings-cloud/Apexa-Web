'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  LayoutDashboard,
  PlusCircle,
  Building2,
  Award,
  Archive,
  Film,
  Mail,
  Users,
  UserCheck,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Shield,
  CheckCircle2,
  Layers,
  Globe,
  FileText,
  FileCheck,
  MapPin,
  Sparkles,
  Orbit,
  FolderOpen,
  Briefcase,
  BookOpen,
  ChevronDown,
  Target,
  DollarSign,
  Bot,
  Activity,
  MessageSquare,
} from 'lucide-react'
import { AdminToastProvider } from './AdminToast'
import AdminNotificationBell from './AdminNotificationBell'
import { playLuxuryNotificationChime } from '@/lib/audioChime'

interface AdminProfile {
  id: string
  email: string
  name?: string | null
  role?: string | null
  roleDescription?: string | null
  permissions?: string[]
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const router = useRouter()

  const [mobileOpen, setMobileOpen] = useState(false)
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [profile, setProfile] = useState<AdminProfile | null>(null)
  const [profileModalOpen, setProfileModalOpen] = useState(false)

  useEffect(() => {
    if (pathname === '/admin/login') return

    fetch('/api/admin/auth/me', { credentials: 'include' })
      .then((res) => {
        if (res.status === 401) {
          router.push('/admin/login')
          return null
        }
        return res.ok ? res.json() : null
      })
      .then((data) => {
        if (data) setProfile(data)
      })
      .catch((err) => {
        console.error('Error fetching admin profile:', err)
      })
  }, [pathname, router])

  // Real-time notification poller with luxury audio drop chime
  const previousAlertsRef = React.useRef<number>(0)
  const [adminAlerts, setAdminAlerts] = useState<{
    pendingSubmissions: number
    newEnquiries: number
    newLeadMessages: number
  } | null>(null)

  useEffect(() => {
    if (pathname === '/admin/login') return

    let isMounted = true
    async function checkAlerts() {
      try {
        const res = await fetch('/api/admin/live-check', {
          credentials: 'include',
          cache: 'no-store',
        })
        if (!res.ok) return
        const data = await res.json()
        if (!isMounted || !data.success) return

        const total = Number(data.totalAlerts || 0)
        previousAlertsRef.current = total
        setAdminAlerts({
          pendingSubmissions: data.pendingSubmissions || 0,
          newEnquiries: data.newEnquiries || 0,
          newLeadMessages: data.newLeadMessages || 0,
        })
      } catch (e) {}
    }

    checkAlerts()
    const interval = setInterval(checkAlerts, 12000)
    return () => {
      isMounted = false
      clearInterval(interval)
    }
  }, [pathname, router])

  // If on login page, render clean layout without sidebar
  if (pathname === '/admin/login') {
    return (
      <div className="admin-portal min-h-screen bg-[#A3B4C4] text-[#0B1320]">
        {children}
      </div>
    )
  }

  const handleLogout = async () => {
    try {
      setLoggingOut(true)
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        credentials: 'include',
      })
      router.push('/admin/login')
      router.refresh()
    } catch (error) {
      console.error('Logout error:', error)
      setLoggingOut(false)
    }
  }

  const currentTab = searchParams ? searchParams.get('tab') : null

  const NAV_GROUPS = [
    {
      title: 'Portfolio',
      icon: Building2,
      items: [
        { label: 'Dashboard', href: '/admin', icon: LayoutDashboard },
        { label: 'Add Project', href: '/admin/properties/new', icon: PlusCircle, badge: 'New' },
        { label: 'Current Project', href: '/admin/properties?tab=current', icon: Building2 },
        { label: 'Soldout Project', href: '/admin/properties?tab=sold', icon: Award },
        { label: 'Sales & Revenue', href: '/admin/sales-revenue', icon: DollarSign },
        { label: 'Deleted Project', href: '/admin/properties?tab=archived', icon: Archive },
      ],
    },
    {
      title: 'Website CMS',
      icon: Globe,
      items: [
        { label: 'Homepage Video', href: '/admin/homepage-video', icon: Film },
        { label: 'Homepage Copy', href: '/admin/homepage', icon: FileText },
        { label: 'One Team', href: '/admin/one-team', icon: Layers },
        { label: 'Collection Media', href: '/admin/collection-media', icon: Globe },
        { label: 'Countries Directory', href: '/admin/countries', icon: MapPin },
        { label: 'Services', href: '/admin/services', icon: Briefcase },
        { label: 'Featured Launches', href: '/admin/launches', icon: Sparkles },
        { label: 'Spaces in Round', href: '/admin/space-in-round', icon: Orbit },
        { label: 'Insights & Articles', href: '/admin/insights', icon: BookOpen },
        { label: 'Media Library', href: '/admin/media', icon: FolderOpen },
      ],
    },
    {
      title: 'Operations',
      icon: Settings,
      items: [
        {
          label: 'Messages / Contact',
          href: '/admin/messages',
          icon: Mail,
          badge: adminAlerts?.newEnquiries ? String(adminAlerts.newEnquiries) : undefined,
        },
        { label: 'Team Management', href: '/admin/users', icon: Users },
        { label: 'Data Management', href: '/admin/data-management', icon: Shield, badge: 'Vault' },
        { label: 'Account Management', href: '/admin/account', icon: UserCheck },
        { label: 'Settings Hub', href: '/admin/settings', icon: Settings },
      ],
    },
    {
      title: 'CRM',
      icon: Users,
      items: [
        {
          label: 'Lead Management',
          href: '/admin/leads',
          icon: Target,
          badge: adminAlerts?.newLeadMessages ? String(adminAlerts.newLeadMessages) : undefined,
          children: [
            { label: 'Overview', href: '/admin/leads' },
            { label: 'All Leads', href: '/admin/leads/all' },
            { label: 'Closed Leads', href: '/admin/leads/closed' },
            { label: 'Deleted Leads', href: '/admin/leads/deleted' },
            {
              label: 'Lead Messages',
              href: '/admin/leads/messages',
              badge: adminAlerts?.newLeadMessages ? String(adminAlerts.newLeadMessages) : undefined,
            },
            { label: 'Follow-ups', href: '/admin/leads/follow-ups' },
            { label: 'Deals & Revenue', href: '/admin/leads/deals' },
            { label: 'Reports', href: '/admin/leads/reports' },
          ],
        },
        {
          label: 'Agent Management',
          href: '/admin/agents',
          icon: Users,
          badge: adminAlerts?.pendingSubmissions ? String(adminAlerts.pendingSubmissions) : undefined,
          children: [
            { label: 'Agent Network', href: '/admin/agents' },
            { label: 'Agent Leads & Activity', href: '/admin/agents/leads' },
            {
              label: 'Agent Submissions',
              href: '/admin/submissions',
              badge: adminAlerts?.pendingSubmissions ? String(adminAlerts.pendingSubmissions) : undefined,
            },
          ],
        },
      ],
    },
    {
      title: 'Apex AI',
      icon: Bot,
      items: [
        { label: 'Knowledge Base', href: '/admin/apex-ai/knowledge-base', icon: BookOpen, badge: 'RAG' },
        { label: 'Token Usage', href: '/admin/apex-ai/usage', icon: Activity },
        { label: 'AI Chat', href: '/admin/apex-ai/chat', icon: MessageSquare, badge: 'Agent' },
      ],
    },
  ]

  const isCmsSubpage =
    pathname === '/admin/settings' ||
    pathname.startsWith('/admin/homepage') ||
    pathname.startsWith('/admin/one-team') ||
    pathname.startsWith('/admin/collection-media') ||
    pathname.startsWith('/admin/countries') ||
    pathname.startsWith('/admin/services') ||
    pathname.startsWith('/admin/launches') ||
    pathname.startsWith('/admin/space-in-round') ||
    pathname.startsWith('/admin/insights') ||
    pathname.startsWith('/admin/media') ||
    pathname.startsWith('/admin/ai-usage')

  const CMS_SUB_TABS = [
    { label: 'Settings Hub', href: '/admin/settings' },
    { label: 'Homepage Video', href: '/admin/homepage-video' },
    { label: 'Homepage Copy', href: '/admin/homepage' },
    { label: 'One Team', href: '/admin/one-team' },
    { label: 'Collection Media', href: '/admin/collection-media' },
    { label: 'Countries', href: '/admin/countries' },
    { label: 'Services', href: '/admin/services' },
    { label: 'Launches', href: '/admin/launches' },
    { label: 'Spaces in Round', href: '/admin/space-in-round' },
    { label: 'Insights', href: '/admin/insights' },
    { label: 'Media Library', href: '/admin/media' },
    { label: 'AI Audit', href: '/admin/ai-usage' },
  ]

  const isNavItemActive = (item: { label: string; href: string }) => {
    if (item.label === 'Dashboard') {
      return pathname === '/admin'
    }
    if (item.label === 'Add Project') {
      return pathname === '/admin/properties/new' || pathname === '/admin/projects/new'
    }
    if (item.label === 'Current Project') {
      return (pathname === '/admin/properties' && (!currentTab || currentTab === 'current')) ||
        (pathname.startsWith('/admin/properties/') && pathname !== '/admin/properties/new')
    }
    if (item.label === 'Soldout Project') {
      return pathname === '/admin/properties' && currentTab === 'sold'
    }
    if (item.label === 'Deleted Project') {
      return pathname === '/admin/properties' && currentTab === 'archived'
    }
    if (item.label === 'Homepage Video') {
      return pathname === '/admin/homepage-video'
    }
    if (item.label === 'Homepage Copy') {
      return pathname === '/admin/homepage'
    }
    if (item.label === 'One Team') {
      return pathname === '/admin/one-team'
    }
    if (item.label === 'Collection Media') {
      return pathname.startsWith('/admin/collection-media')
    }
    if (item.label === 'Countries Directory') {
      return pathname.startsWith('/admin/countries')
    }
    if (item.label === 'Services') {
      return pathname.startsWith('/admin/services')
    }
    if (item.label === 'Featured Launches') {
      return pathname.startsWith('/admin/launches')
    }
    if (item.label === 'Spaces in Round') {
      return pathname.startsWith('/admin/space-in-round')
    }
    if (item.label === 'Media Library') {
      return pathname.startsWith('/admin/media')
    }
    if (item.label === 'Lead Management') {
      return pathname.startsWith('/admin/leads')
    }
    if (item.label === 'Agent Management') {
      return pathname.startsWith('/admin/agents') || pathname.startsWith('/admin/submissions')
    }
    if (item.label === 'Agent Network') {
      return pathname.startsWith('/admin/agents')
    }
    if (item.label === 'Agent Submissions') {
      return pathname.startsWith('/admin/submissions')
    }
    if (item.label === 'Messages / Contact') {
      return pathname === '/admin/messages' || pathname.startsWith('/admin/enquiries')
    }
    if (item.label === 'Team Management') {
      return pathname === '/admin/users' || pathname.startsWith('/admin/users/') || pathname === '/admin/team'
    }
    if (item.label === 'Account Management') {
      return pathname === '/admin/account'
    }
    if (item.label === 'Settings Hub') {
      return pathname === '/admin/settings'
    }
    if (item.label === 'Knowledge Base') {
      return pathname.startsWith('/admin/apex-ai/knowledge-base') || pathname === '/admin/apex-ai'
    }
    if (item.label === 'Token Usage') {
      return pathname.startsWith('/admin/apex-ai/usage')
    }
    if (item.label === 'AI Chat') {
      return pathname.startsWith('/admin/apex-ai/chat')
    }
    return pathname === item.href
  }

  // Collapsible dropdown states for sidebar sections
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const isCrm =
      pathname.startsWith('/admin/leads') ||
      pathname.startsWith('/admin/agents') ||
      pathname.startsWith('/admin/submissions')

    const isOps =
      pathname === '/admin/messages' ||
      pathname.startsWith('/admin/enquiries') ||
      pathname === '/admin/users' ||
      pathname.startsWith('/admin/users/') ||
      pathname === '/admin/team' ||
      pathname === '/admin/account' ||
      pathname === '/admin/settings'

    const isCms =
      pathname.startsWith('/admin/homepage') ||
      pathname.startsWith('/admin/one-team') ||
      pathname.startsWith('/admin/collection-media') ||
      pathname.startsWith('/admin/countries') ||
      pathname.startsWith('/admin/services') ||
      pathname.startsWith('/admin/launches') ||
      pathname.startsWith('/admin/space-in-round') ||
      pathname.startsWith('/admin/media')

    const isApexAi = pathname.startsWith('/admin/apex-ai')

    return {
      'Portfolio': !isOps && !isCms && !isCrm && !isApexAi,
      'Website CMS': isCms,
      'Operations': isOps,
      'CRM': isCrm,
      'Apex AI': isApexAi,
    }
  })

  // Auto-expand section containing the active item upon navigation
  useEffect(() => {
    NAV_GROUPS.forEach((group) => {
      const hasActive = group.items.some((item) => isNavItemActive(item))
      if (hasActive) {
        setOpenGroups((prev) => ({
          ...prev,
          [group.title]: true,
        }))
      }
    })
  }, [pathname, currentTab])

  const [openSubMenus, setOpenSubMenus] = useState<Record<string, boolean>>(() => ({
    'Lead Management': pathname.startsWith('/admin/leads'),
    'Agent Management': pathname.startsWith('/admin/agents') || pathname.startsWith('/admin/submissions'),
  }))

  const toggleSubMenu = (label: string) => {
    setOpenSubMenus((prev) => ({ ...prev, [label]: !prev[label] }))
  }

  const toggleGroup = (title: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [title]: !prev[title],
    }))
  }

  return (
    <AdminToastProvider>
      <div className="admin-portal min-h-screen bg-[#A3B4C4] text-[#0B1320] flex flex-col md:flex-row font-sans selection:bg-[#0B1320]/15">
      {/* Mobile Top Header */}
      <header className="md:hidden flex items-center justify-between px-5 py-4 border-b border-black/10 bg-[#8FA0B2] sticky top-0 z-40 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-md border border-black/15 flex items-center justify-center bg-[#070E1C] shadow-sm p-1 overflow-hidden shrink-0">
            <Image
              src="/apex-logo-icon.png"
              alt="Apex Pacific Holdings"
              width={28}
              height={28}
              className="w-full h-full object-contain"
              priority
            />
          </div>
          <div>
            <h1 className="text-xs uppercase tracking-[0.2em] font-medium text-[#0B1320]">Apex Pacific</h1>
            <p className="text-[10px] tracking-widest text-[#0E2A47] uppercase font-mono font-semibold">Admin Portal</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <AdminNotificationBell />
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded border border-black/10 bg-white/40 text-[#0B1320] hover:bg-white/70 transition-colors"
            aria-label="Toggle Navigation"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Sidebar for Desktop & Mobile Overlay - Sticky and Constant on Desktop */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#8FA0B2] border-r border-black/10 flex flex-col justify-between transition-transform duration-300 ease-in-out md:sticky md:top-0 md:h-screen md:max-h-screen shrink-0 md:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="p-5 border-b border-black/10 bg-[#8FA0B2] shrink-0">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md border border-black/15 flex items-center justify-center bg-[#070E1C] shadow-sm p-1.5 overflow-hidden shrink-0">
                <Image
                  src="/apex-logo-icon.png"
                  alt="Apex Pacific Holdings"
                  width={32}
                  height={32}
                  className="w-full h-full object-contain"
                  priority
                />
              </div>
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#0B1320] block">
                  Apex Pacific
                </span>
                <span className="text-[10px] uppercase tracking-[0.28em] text-[#0E2A47] font-mono font-semibold block">
                  Admin Panel
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <AdminNotificationBell align="left" />
              <button
                onClick={() => setMobileOpen(false)}
                className="md:hidden text-gray-700 hover:text-black p-1"
                aria-label="Close Sidebar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Admin User Profile Card */}
          <Link
            href="/admin/account"
            onClick={() => setMobileOpen(false)}
            className="w-full block p-2.5 rounded-lg bg-white/80 border border-black/10 hover:border-black/30 transition-all group shadow-sm"
            title="View Administrator Account & Profile"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 min-w-0">
                <Shield className="w-3.5 h-3.5 text-[#0E2A47] shrink-0" />
                <span className="text-[11px] font-medium text-[#0B1320] truncate group-hover:text-black transition-colors">
                  {profile?.name || profile?.email?.split('@')[0] || 'Administrator'}
                </span>
              </div>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-black/10 text-[#0B1320] font-mono tracking-wider font-semibold uppercase border border-black/15">
                {profile?.role || 'SUPER_ADMIN'}
              </span>
            </div>
            {profile?.email && (
              <p className="text-[10px] text-gray-600 truncate pl-5 font-mono mt-0.5">
                {profile.email}
              </p>
            )}
          </Link>
        </div>

        {/* Navigation Section: COLLAPSIBLE DROPDOWN ACCORDION SIDEBAR */}
        <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-2 scrollbar-thin scrollbar-thumb-black/10">
          {NAV_GROUPS.map((group) => {
            const GroupIcon = group.icon
            const isOpen = !!openGroups[group.title]
            const hasActiveChild = group.items.some((item) => isNavItemActive(item))

            return (
              <div
                key={group.title}
                className="rounded-xl overflow-hidden bg-black/[0.04] border border-black/10 shadow-xs transition-all"
              >
                {/* Collapsible Section Header / Dropdown Toggle Button */}
                <button
                  type="button"
                  onClick={() => toggleGroup(group.title)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-semibold tracking-wide transition-all duration-150 cursor-pointer select-none ${
                    hasActiveChild
                      ? 'bg-white/70 text-[#0B1320] shadow-xs'
                      : 'text-[#0E2A47]/85 hover:bg-white/40 hover:text-[#0B1320]'
                  }`}
                  aria-expanded={isOpen}
                >
                  <div className="flex items-center gap-2.5">
                    <GroupIcon className={`w-4 h-4 ${hasActiveChild ? 'text-[#0B1320]' : 'text-[#0E2A47]/70'}`} />
                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider">{group.title}</span>
                    {hasActiveChild && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 inline-block" title="Active section" />
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-black/10 text-[#0E2A47] font-semibold">
                      {group.items.length}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#0E2A47] transition-transform duration-200 transform ${
                        isOpen ? 'rotate-180' : 'rotate-0'
                      }`}
                    />
                  </div>
                </button>

                {/* Dropdown Sub-Items */}
                {isOpen && (
                  <div className="px-2 py-1.5 space-y-0.5 border-t border-black/5 bg-black/[0.02] animate-in fade-in slide-in-from-top-1 duration-150">
                    {group.items.map((item: any) => {
                      const Icon = item.icon
                      const active = isNavItemActive(item)
                      const hasChildren = Array.isArray(item.children) && item.children.length > 0

                      if (hasChildren) {
                        const subOpen = !!openSubMenus[item.label]
                        return (
                          <div key={item.label} className="space-y-0.5">
                            <button
                              type="button"
                              onClick={() => toggleSubMenu(item.label)}
                              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer ${
                                active
                                  ? 'bg-white text-[#0B1320] border border-black/15 shadow-sm font-semibold'
                                  : 'text-[#1E293B] hover:text-[#0B1320] hover:bg-white/50 border border-transparent'
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#0B1320]' : 'text-[#334155]'}`} />
                                <span>{item.label}</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {item.badge && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-600/15 text-emerald-800 font-mono font-semibold uppercase border border-emerald-600/30">
                                    {item.badge}
                                  </span>
                                )}
                                <ChevronDown
                                  className={`w-3.5 h-3.5 text-[#334155] transition-transform duration-150 ${
                                    subOpen ? 'rotate-180' : 'rotate-0'
                                  }`}
                                />
                              </div>
                            </button>
                            {subOpen && (
                              <div className="pl-5 pr-1 py-0.5 space-y-0.5">
                                {item.children.map((sub: { label: string; href: string; badge?: string }) => {
                                  const subActive =
                                    sub.href === '/admin/leads'
                                      ? pathname === '/admin/leads'
                                      : sub.href === '/admin/agents'
                                      ? pathname === '/admin/agents' ||
                                        (pathname.startsWith('/admin/agents/') &&
                                          !pathname.startsWith('/admin/agents/leads'))
                                      : pathname === sub.href || pathname.startsWith(`${sub.href}/`)
                                  return (
                                    <Link
                                      key={sub.label}
                                      href={sub.href}
                                      onClick={() => setMobileOpen(false)}
                                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-all ${
                                        subActive
                                          ? 'bg-white text-[#0B1320] border border-black/15 shadow-xs font-semibold'
                                          : 'text-[#1E293B]/90 hover:text-[#0B1320] hover:bg-white/50 border border-transparent'
                                      }`}
                                    >
                                      <span>{sub.label}</span>
                                      {sub.badge && (
                                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-600/15 text-emerald-800 font-mono font-semibold uppercase border border-emerald-600/30">
                                          {sub.badge}
                                        </span>
                                      )}
                                    </Link>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                        )
                      }

                      return (
                        <Link
                          key={item.label}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-all duration-150 ${
                            active
                              ? 'bg-white text-[#0B1320] border border-black/15 shadow-sm font-semibold'
                              : 'text-[#1E293B] hover:text-[#0B1320] hover:bg-white/50 border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#0B1320]' : 'text-[#334155]'}`} />
                            <span>{item.label}</span>
                          </div>
                          {item.badge && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-600/15 text-emerald-800 font-mono font-semibold uppercase border border-emerald-600/30">
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </nav>

        {/* Footer Actions */}
        <div className="p-3.5 border-t border-black/10 space-y-2 bg-[#8FA0B2] shrink-0">
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between w-full px-3.5 py-2 rounded-md text-xs text-[#1E293B] hover:text-[#0B1320] hover:bg-white/40 transition-colors"
          >
            <span className="flex items-center gap-2">
              <ExternalLink className="w-3.5 h-3.5" />
              Live Website
            </span>
            <span className="text-[10px] font-mono text-[#334155]">↗</span>
          </Link>

          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex items-center gap-2.5 w-full px-3.5 py-2 rounded-md text-xs text-rose-800 hover:text-rose-950 hover:bg-rose-500/15 border border-transparent hover:border-rose-500/25 transition-all font-medium disabled:opacity-50 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{loggingOut ? 'Signing out...' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>

      {/* Backdrop for mobile drawer */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden"
        />
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Desktop Top Header Bar with Prominent Live Notification Desk */}
        <header className="hidden md:flex items-center justify-between px-8 py-3 bg-[#8FA0B2]/50 backdrop-blur-md border-b border-black/10 sticky top-0 z-30 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-mono text-[#0B1320]/70">
            <span className="font-semibold text-[#0B1320]">Apex Pacific</span>
            <span>/</span>
            <span className="text-[#0E2A47] font-semibold uppercase tracking-wider">
              {pathname === '/admin'
                ? 'Dashboard'
                : pathname === '/admin/submissions'
                ? 'Agent Submissions'
                : pathname === '/admin/messages'
                ? 'Client Enquiries'
                : pathname === '/admin/properties'
                ? 'Portfolio Management'
                : pathname === '/admin/properties/new'
                ? 'Add Project'
                : pathname === '/admin/agents'
                ? 'Agent Network'
                : pathname.startsWith('/admin/leads')
                ? 'CRM / Lead Management'
                : pathname.replace('/admin/', '').replace(/-/g, ' ')}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <AdminNotificationBell />
            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-[#0B1320]/80 hover:text-[#0B1320] flex items-center gap-1.5 font-mono px-3 py-1.5 rounded-lg border border-black/15 bg-white/40 hover:bg-white/70 transition shadow-2xs"
              title="Open Public Website"
            >
              <span>Live Site</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </header>

        {isCmsSubpage && (
          <div className="w-full bg-[#8FA0B2]/95 border-b border-black/10 px-4 md:px-8 py-2.5 backdrop-blur-md sticky top-0 z-30 shadow-sm">
            <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 overflow-x-auto scrollbar-none py-0.5">
              <span className="text-[10px] uppercase font-mono font-bold tracking-wider text-[#0B1320] shrink-0 flex items-center gap-1.5 mr-2">
                <Settings className="w-3.5 h-3.5 text-[#0E2A47]" />
                CMS Configuration
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {CMS_SUB_TABS.map((tab) => {
                  const isActive =
                    tab.href === '/admin/settings'
                      ? pathname === '/admin/settings'
                      : pathname.startsWith(tab.href) ||
                        (tab.href === '/admin/homepage-video' && pathname === '/admin/homepage')
                  return (
                    <Link
                      key={tab.label}
                      href={tab.href}
                      className={`px-3 py-1.5 rounded-md text-[11px] font-medium font-mono tracking-tight transition-all shrink-0 ${
                        isActive
                          ? 'bg-white text-[#0B1320] font-bold shadow-sm border border-black/15'
                          : 'text-[#1E293B] hover:text-[#0B1320] hover:bg-white/40'
                      }`}
                    >
                      {tab.label}
                    </Link>
                  )
                })}
              </div>
            </div>
          </div>
        )}
        <div className="flex-1 p-4 sm:p-6 md:p-8 pb-24 md:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </div>
      </main>

      {/* ======================================================== */}
      {/* MOBILE FIXED BOTTOM NAVIGATION BAR (ADMIN)               */}
      {/* ======================================================== */}
      <nav
        aria-label="Admin mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-black/10 px-1.5 py-2 grid grid-cols-[1fr_auto_1fr] items-center gap-1 shadow-[0_-4px_20px_rgba(11,19,32,0.08)]"
      >
        {/* Left group (3 items): Dashboard, All Leads, Agents */}
        <div className="grid grid-cols-3 items-center">
          <Link
            href="/admin"
            className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-lg transition ${
              pathname === '/admin'
                ? 'text-[#0B1320] font-bold'
                : 'text-[#0B1320]/55 hover:text-[#0B1320]'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 mb-0.5" />
            <span className="text-[9px] tracking-tight truncate max-w-full">Dashboard</span>
            {pathname === '/admin' && (
              <span className="w-1 h-1 rounded-full bg-[#0B1320] mt-0.5" />
            )}
          </Link>

          <Link
            href="/admin/leads/all"
            className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-lg transition ${
              pathname.startsWith('/admin/leads')
                ? 'text-[#0B1320] font-bold'
                : 'text-[#0B1320]/55 hover:text-[#0B1320]'
            }`}
          >
            <Target className="w-4 h-4 mb-0.5" />
            <span className="text-[9px] tracking-tight truncate max-w-full">All Leads</span>
            {pathname.startsWith('/admin/leads') && (
              <span className="w-1 h-1 rounded-full bg-[#0B1320] mt-0.5" />
            )}
          </Link>

          <Link
            href="/admin/agents"
            className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-lg transition ${
              pathname.startsWith('/admin/agents') || pathname === '/admin/submissions'
                ? 'text-[#0B1320] font-bold'
                : 'text-[#0B1320]/55 hover:text-[#0B1320]'
            }`}
          >
            <Users className="w-4 h-4 mb-0.5" />
            <span className="text-[9px] tracking-tight truncate max-w-full">Agents</span>
            {(pathname.startsWith('/admin/agents') || pathname === '/admin/submissions') && (
              <span className="w-1 h-1 rounded-full bg-[#0B1320] mt-0.5" />
            )}
          </Link>
        </div>

        {/* Center (Dead-Center Raised Button): Add Project */}
        <Link
          href="/admin/properties/new"
          className="flex flex-col items-center justify-center -mt-5 px-1.5 group"
        >
          <div className="w-12 h-12 rounded-full bg-[#0B1320] text-white flex items-center justify-center shadow-lg shadow-black/25 ring-4 ring-white group-active:scale-95 transition">
            <PlusCircle className="w-6 h-6 stroke-[2.2]" />
          </div>
          <span className="text-[9.5px] text-[#0B1320] font-bold mt-1 whitespace-nowrap">
            Add Project
          </span>
        </Link>

        {/* Right group (2 items): Messages, More */}
        <div className="grid grid-cols-2 items-center">
          <Link
            href="/admin/messages"
            className={`relative flex flex-col items-center justify-center py-1 px-1 rounded-lg transition ${
              pathname === '/admin/messages' || pathname.startsWith('/admin/enquiries')
                ? 'text-[#0B1320] font-bold'
                : 'text-[#0B1320]/55 hover:text-[#0B1320]'
            }`}
          >
            <div className="relative">
              <Mail className="w-4 h-4 mb-0.5" />
              {Boolean(adminAlerts?.newEnquiries) && (
                <span className="absolute -top-1 -right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#0B1320] text-white text-[8px] font-mono flex items-center justify-center">
                  {adminAlerts?.newEnquiries}
                </span>
              )}
            </div>
            <span className="text-[9.5px] tracking-tight truncate max-w-full">Messages</span>
            {(pathname === '/admin/messages' || pathname.startsWith('/admin/enquiries')) && (
              <span className="w-1 h-1 rounded-full bg-[#0B1320] mt-0.5" />
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileMoreOpen(true)}
            className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg transition cursor-pointer ${
              mobileMoreOpen ? 'text-[#0B1320] font-bold' : 'text-[#0B1320]/55 hover:text-[#0B1320]'
            }`}
          >
            <Menu className="w-4 h-4 mb-0.5" />
            <span className="text-[9.5px] tracking-tight">More</span>
          </button>
        </div>
      </nav>

      {/* ======================================================== */}
      {/* MOBILE SLIDE-UP "MORE" DRAWER (ALL ADMIN OPTIONS)        */}
      {/* ======================================================== */}
      {mobileMoreOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-sm">
          <div
            className="fixed inset-0"
            onClick={() => setMobileMoreOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-label="Admin Navigation Menu"
            className="relative z-10 bg-white rounded-t-3xl border-t border-black/15 p-5 shadow-2xl max-h-[82vh] overflow-y-auto space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-black/10">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#070E1C] p-1.5 flex items-center justify-center">
                  <Image
                    src="/apex-logo-icon.png"
                    alt="Apex Pacific Holdings"
                    width={24}
                    height={24}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1320]">
                    {profile?.name || 'Administrator'}
                  </h3>
                  <p className="text-[11px] font-mono text-[#0B1320]/60">
                    {profile?.role || 'SUPER_ADMIN'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Close Admin menu"
                className="p-1.5 rounded-full text-[#0B1320]/50 hover:text-[#0B1320] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {NAV_GROUPS.map((group) => (
                <div key={group.title} className="space-y-1.5">
                  <h4 className="px-2 text-[10px] font-mono uppercase tracking-wider text-[#0B1320]/50 font-semibold">
                    {group.title}
                  </h4>
                  <div className="grid grid-cols-1 gap-1">
                    {group.items.map((item) => {
                      const Icon = item.icon
                      const active = isNavItemActive(item)
                      return (
                        <div key={item.href + item.label} className="space-y-1">
                          <Link
                            href={item.href}
                            onClick={() => setMobileMoreOpen(false)}
                            className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition ${
                              active
                                ? 'bg-[#0B1320] text-white font-semibold'
                                : 'text-[#0B1320] hover:bg-slate-100'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <Icon className="w-4 h-4 shrink-0" />
                              <span>{item.label}</span>
                            </div>
                            {item.badge && (
                              <span
                                className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                                  active
                                    ? 'bg-white/20 text-white'
                                    : 'bg-[#0B1320]/10 text-[#0B1320]'
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}
                          </Link>
                          {'children' in item && Array.isArray(item.children) && (
                            <div className="pl-7 grid grid-cols-2 gap-1">
                              {item.children.map((child) => (
                                <Link
                                  key={child.href}
                                  href={child.href}
                                  onClick={() => setMobileMoreOpen(false)}
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between ${
                                    pathname === child.href
                                      ? 'bg-[#0B1320]/10 text-[#0B1320] font-semibold'
                                      : 'text-[#0B1320]/70 hover:bg-slate-100'
                                  }`}
                                >
                                  <span className="truncate">{child.label}</span>
                                  {child.badge && (
                                    <span className="text-[9px] font-mono px-1 rounded bg-[#0B1320]/10">
                                      {child.badge}
                                    </span>
                                  )}
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}

              {/* AI Audit quick link */}
              <div className="space-y-1.5">
                <h4 className="px-2 text-[10px] font-mono uppercase tracking-wider text-[#0B1320]/50 font-semibold">
                  Intelligence
                </h4>
                <Link
                  href="/admin/ai-usage"
                  onClick={() => setMobileMoreOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs transition ${
                    pathname.startsWith('/admin/ai-usage')
                      ? 'bg-[#0B1320] text-white font-semibold'
                      : 'text-[#0B1320] hover:bg-slate-100'
                  }`}
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>AI Usage &amp; Audit</span>
                </Link>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="w-full py-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-4 h-4" />
              <span>{loggingOut ? 'Signing Out...' : 'Sign Out Admin Session'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Quick Profile Modal */}
      {profileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white border border-black/10 rounded-xl shadow-2xl max-w-md w-full p-6 text-[#0B1320] space-y-5">
            <div className="flex items-center justify-between border-b border-black/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#A3B4C4] border border-black/15 flex items-center justify-center text-[#0B1320] shadow-sm">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#0B1320]">Administrator Profile</h3>
                  <p className="text-xs text-gray-500">Apex Pacific Holdings</p>
                </div>
              </div>
              <button
                onClick={() => setProfileModalOpen(false)}
                className="text-gray-500 hover:text-black p-1 rounded-md transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-black/5 space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-gray-500 block">Name</span>
                <p className="text-sm font-medium text-[#0B1320]">{profile?.name || 'Administrator'}</p>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-black/5 space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-gray-500 block">Email Address</span>
                <p className="text-xs font-mono text-[#0B1320]">{profile?.email || '—'}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 border border-black/5 space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-gray-500 block">System Role</span>
                  <span className="inline-block px-2 py-0.5 rounded bg-black/10 text-[#0B1320] font-mono text-[10px] font-semibold border border-black/15">
                    {profile?.role || 'SUPER_ADMIN'}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-black/5 space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-gray-500 block">Status</span>
                  <div className="flex items-center gap-1.5 text-emerald-600 text-[11px] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Active</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-black/10">
              <Link
                href="/admin/account"
                onClick={() => setProfileModalOpen(false)}
                className="text-xs text-[#0B1320] font-semibold hover:underline flex items-center gap-1"
              >
                <span>Full Account Management</span>
                <span>→</span>
              </Link>
              <button
                onClick={() => setProfileModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#0B1320] hover:bg-black text-xs text-white font-medium transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </AdminToastProvider>
  )
}
