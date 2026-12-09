/**
 * Global Theme Design Tokens & Helper Classes
 * Warm Luxury Palette:
 * - Main Background: Warm Ivory / Pale Off-White (#FBF9F6 to #FFFFFF)
 * - Headings & Primary Body Text: Slate/Charcoal Black (#0B1325 to #1D263B)
 * - Secondary Text & Labels: Muted Gray-Brown (#6B6661)
 * - Buttons: Pure White Background (#FFFFFF), Black Text (#0B1325)
 */

export const THEME_COLORS = {
  light: {
    bgMain: '#FBF9F6',
    bgSurface: '#FFFFFF',
    bgSecondary: '#F5F2EC',
    textHeading: '#0B1325',
    textPrimary: '#0B1325',
    textSecondary: '#1D263B',
    textMuted: '#6B6661',
    buttonBg: '#FFFFFF',
    buttonText: '#0B1325',
    borderLight: 'rgba(11, 19, 37, 0.08)',
    borderDefault: 'rgba(11, 19, 37, 0.15)',
    borderStrong: 'rgba(11, 19, 37, 0.30)',
  },
  dark: {
    bgMain: '#040A1C',
    bgSurface: '#071230',
    bgSecondary: '#0C1B45',
    textHeading: '#FFFFFF',
    textPrimary: '#FFFFFF',
    textSecondary: '#D3DDF2',
    textMuted: '#8A9BBE',
    accentSky: '#B8C7E6',
    borderLight: 'rgba(184, 199, 230, 0.14)',
    borderDefault: 'rgba(184, 199, 230, 0.24)',
    borderStrong: 'rgba(184, 199, 230, 0.40)',
  },
} as const

export const themeTokens = {
  // Drawer & Full-screen overlays
  drawer: {
    container: (isLight: boolean) =>
      isLight ? 'bg-[#FBF9F6] text-[#0B1325]' : 'bg-[#040A1C] text-[#FFFFFF]',
    header: (isLight: boolean) =>
      isLight
        ? 'bg-[#FBF9F6]/95 border-[#0B1325]/10 text-[#0B1325]'
        : 'bg-[#040A1C]/95 border-[rgba(184,199,230,0.14)] text-[#FFFFFF]',
    brand: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#B8C7E6]',
    closeButton: (isLight: boolean) =>
      isLight
        ? 'border-[#0B1325]/20 hover:border-[#0B1325] text-[#0B1325] bg-white/60 hover:bg-[#0B1325]/5 shadow-sm'
        : 'border-[rgba(184,199,230,0.40)] hover:border-[#FFFFFF] text-[#FFFFFF] hover:text-[#0A1A3F] bg-[rgba(184,199,230,0.08)] hover:bg-[#FFFFFF] shadow-lg',
  },

  // Typography
  typography: {
    heading: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    headingAccent: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#D3DDF2]',
    subheading: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    primary: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    secondary: (isLight: boolean) =>
      isLight ? 'text-[#1D263B]' : 'text-[#D3DDF2]',
    muted: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#8A9BBE]',
  },

  // Buttons & Filter Pills
  button: {
    // Default luxury white button in light mode, dark glass in dark mode
    default: (isLight: boolean, isSelected?: boolean) => {
      if (isLight) {
        return isSelected
          ? 'bg-[#0B1325] text-white border-[#0B1325] shadow-md scale-[1.02]'
          : 'bg-white text-[#0B1325] border-[#0B1325]/15 hover:border-[#0B1325]/40 hover:bg-[#FDFCFB] shadow-sm'
      }
      return isSelected
        ? 'bg-[#0B1838] border-[#0B1838] text-[#FFFFFF] font-semibold scale-[1.02]'
        : 'bg-[rgba(184,199,230,0.08)] border-[rgba(184,199,230,0.24)] text-[#D3DDF2] hover:border-[rgba(184,199,230,0.40)] hover:text-[#FFFFFF]'
    },
    // Primary action button (e.g. Search, Submit)
    primary: (isLight: boolean) =>
      isLight
        ? 'bg-white text-[#0B1325] border border-[#0B1325]/25 hover:border-[#0B1325]/60 hover:bg-[#FDFCFB] shadow-md'
        : 'bg-[#0B1838] text-[#FFFFFF] hover:bg-[#132659] border border-[rgba(255,255,255,0.18)] shadow-[0_20px_50px_rgba(1,4,14,0.6)]',
    // Card explore button
    cardAction: (isLight: boolean) =>
      isLight
        ? 'bg-white text-[#0B1325] border border-[#0B1325]/15 hover:border-[#0B1325]/40 hover:bg-[#FDFCFB] shadow-sm'
        : 'border border-[rgba(184,199,230,0.24)] group-hover:border-[rgba(255,255,255,0.45)] bg-[rgba(184,199,230,0.08)] group-hover:bg-[rgba(11,24,56,0.85)] text-[#FFFFFF] group-hover:text-[#FFFFFF] shadow-md',
  },

  // Input & Form Controls
  input: {
    container: (isLight: boolean) =>
      isLight
        ? 'bg-white border-[#0B1325]/20 text-[#0B1325] focus-within:border-[#0B1325] focus-within:ring-2 focus-within:ring-[#0B1325]/10 shadow-sm'
        : 'bg-[rgba(184,199,230,0.06)] border-[rgba(184,199,230,0.24)] text-[#FFFFFF] focus-within:border-[#FFFFFF] focus-within:ring-2 focus-within:ring-[rgba(255,255,255,0.25)] shadow-lg',
    icon: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#B8C7E6]',
    field: (isLight: boolean) =>
      isLight
        ? 'text-[#0B1325] placeholder-[#6B6661]'
        : 'text-[#FFFFFF] placeholder-[#8A9BBE]',
  },

  // Cards
  card: {
    container: (isLight: boolean) =>
      isLight
        ? 'bg-white border-[#0B1325]/10 hover:border-[#0B1325]/30 text-[#0B1325] shadow-md'
        : 'bg-[#0C1B45] border-[rgba(184,199,230,0.24)] hover:border-[rgba(255,255,255,0.45)] text-[#FFFFFF] shadow-xl',
    badge: (isLight: boolean) =>
      isLight
        ? 'bg-white/95 text-[#0B1325] border border-[#0B1325]/15 shadow-sm'
        : 'bg-[#020617]/80 border border-[rgba(184,199,230,0.35)] text-[#F4F7FF] backdrop-blur-md',
  },

  // Dividers
  border: (isLight: boolean) =>
    isLight ? 'border-[#0B1325]/10' : 'border-[rgba(184,199,230,0.14)]',

  // Collection Section Tokens
  collection: {
    container: (isLight: boolean) =>
      isLight
        ? 'bg-[#FBF9F6] border-[#0B1325]/10 shadow-[0_-30px_70px_rgba(11,19,37,0.08)]'
        : 'bg-[#040A1C] border-[rgba(184,199,230,0.14)] shadow-[0_-30px_70px_rgba(1,4,14,0.72)]',
    eyebrow: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#B8C7E6]',
    eyebrowLine: (isLight: boolean) =>
      isLight ? 'bg-[#0B1325]/40' : 'bg-[#FFFFFF]/50',
    title: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    titleAccent: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]/75 font-normal' : 'text-[#D3DDF2]',
    description: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#D3DDF2]',
    searchInput: (isLight: boolean) =>
      isLight
        ? 'bg-white text-[#0B1325] placeholder-[#6B6661] border-[#0B1325]/20 focus:border-[#0B1325] shadow-sm'
        : 'bg-[rgba(184,199,230,0.06)] text-[#FFFFFF] placeholder-[#8A9BBE] border-[rgba(184,199,230,0.24)] focus:border-[#FFFFFF] focus:ring-2 focus:ring-[rgba(255,255,255,0.25)]',
    searchIcon: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]/70' : 'text-[#B8C7E6]',
    filterChip: (isLight: boolean, isSelected: boolean) => {
      if (isLight) {
        return isSelected
          ? 'bg-[#0B1325] text-white font-semibold border-[#0B1325] shadow-sm'
          : 'bg-white text-[#0B1325] border-[#0B1325]/15 hover:border-[#0B1325]/40 hover:bg-[#FDFCFB]'
      }
      return isSelected
        ? 'bg-[#0B1838] border-[#0B1838] text-[#FFFFFF] font-semibold'
        : 'bg-[rgba(184,199,230,0.08)] text-[#D3DDF2] border-[rgba(184,199,230,0.24)] hover:border-[rgba(184,199,230,0.40)] hover:text-[#FFFFFF]'
    },
    carouselCard: (isLight: boolean, isActive: boolean) => {
      if (isLight) {
        return isActive
          ? 'border border-[#0B1325]/30 shadow-[0_20px_50px_rgba(11,19,37,0.18)]'
          : 'border border-[#0B1325]/10 hover:opacity-70'
      }
      return isActive
        ? 'border border-[#D3DDF2]/45 shadow-[0_20px_50px_rgba(1,4,14,0.6)]'
        : 'border border-[rgba(184,199,230,0.14)] hover:opacity-70'
    },
    cardExploreButton: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/20 shadow-md'
        : 'bg-[rgba(184,199,230,0.08)] hover:bg-[#FFFFFF] text-[#FFFFFF] hover:text-[#0A1A3F] border border-[rgba(184,199,230,0.40)] hover:border-[#FFFFFF] backdrop-blur-md shadow-md',
    bottomLabel: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#B8C7E6]',
    bottomTitle: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    bottomSpecs: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#A8B8DA]',
    bottomExploreButton: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/20 hover:border-[#0B1325]/50 shadow-md'
        : 'bg-[rgba(184,199,230,0.08)] hover:bg-[#FFFFFF] text-[#FFFFFF] hover:text-[#0A1A3F] border border-[rgba(184,199,230,0.40)] hover:border-[#FFFFFF] shadow-md',
    divider: (isLight: boolean) =>
      isLight ? 'bg-[#0B1325]/10' : 'bg-[rgba(184,199,230,0.14)]',
  },

  // One Team Section Tokens (Layers 6 & 7)
  oneTeam: {
    container: (isLight: boolean) =>
      isLight
        ? 'bg-[#FBF9F6] border-[#0B1325]/10 shadow-[0_-30px_70px_rgba(11,19,37,0.08)]'
        : 'bg-[#040A1C] border-[rgba(184,199,230,0.14)] shadow-[0_-30px_70px_rgba(1,4,14,0.72)]',
    eyebrow: (isLight: boolean) =>
      isLight ? 'text-[#1D263B] font-semibold tracking-[0.28em]' : 'text-[#B8C7E6] font-semibold tracking-[0.28em]',
    eyebrowLine: (isLight: boolean) =>
      isLight ? 'bg-[#0B1325]/35' : 'bg-[#FFFFFF]/45',
    title: (isLight: boolean) =>
      isLight ? 'text-[#0B1325] font-bold' : 'text-[#FFFFFF] font-bold',
    titleAccent: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]/80 font-medium' : 'text-[#D3DDF2]',
    description: (isLight: boolean) =>
      isLight ? 'text-[#334155]' : 'text-[#D3DDF2]',
    scrollCue: (isLight: boolean) =>
      isLight ? 'text-[#64748B]' : 'text-[#A8B8DA]',
    scrollLine: (isLight: boolean) =>
      isLight
        ? 'bg-gradient-to-b from-[#0B1325]/40 to-transparent'
        : 'bg-gradient-to-b from-[#FFFFFF] to-transparent',
    cardBorder: (isLight: boolean) =>
      isLight ? 'border-[#0B1325]/15 hover:border-[#0B1325]/40' : 'border-[rgba(184,199,230,0.14)] hover:border-[rgba(255,255,255,0.45)]',
    videoContainer: (isLight: boolean) =>
      isLight
        ? 'border border-[#0B1325]/20 shadow-xl'
        : 'border border-[rgba(184,199,230,0.24)] shadow-2xl',
    exploreButton: (isLight: boolean) =>
      isLight
        ? 'bg-white text-[#0B1325] border border-[#0B1325]/20 shadow-sm group-hover:border-[#0B1325]'
        : 'bg-[rgba(184,199,230,0.08)] group-hover:bg-[#FFFFFF] text-[#FFFFFF] group-hover:text-[#0A1A3F] border border-[rgba(184,199,230,0.40)] group-hover:border-[#FFFFFF]',
  },

  // Spaces in the Round Section Tokens (Layer 8)
  spacesInTheRound: {
    container: (isLight: boolean) =>
      isLight
        ? 'bg-[#FBF9F6] border-[#0B1325]/10 shadow-[0_-30px_70px_rgba(11,19,37,0.08)]'
        : 'bg-[#040A1C] border-[rgba(184,199,230,0.14)] shadow-[0_-30px_70px_rgba(1,4,14,0.72)]',
    title: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    titleAccent: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]/75 font-normal' : 'text-[#E3EAF8]',
    description: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#D3DDF2]',
    cardBorder: (isLight: boolean) =>
      isLight
        ? 'border border-[#0B1325]/20 hover:border-[#0B1325]/50 shadow-[0_20px_50px_rgba(11,19,37,0.15)] bg-white'
        : 'border border-[rgba(184,199,230,0.24)] hover:border-[rgba(255,255,255,0.45)] shadow-[0_20px_50px_rgba(1,4,14,0.6)] bg-[#0C1B45]',
    visitButton: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/20 hover:border-[#0B1325]/50 shadow-md'
        : 'bg-[rgba(184,199,230,0.08)] hover:bg-[#FFFFFF] text-[#FFFFFF] hover:text-[#0A1A3F] border border-[rgba(184,199,230,0.40)] hover:border-[#FFFFFF]',
    navButton: (isLight: boolean) =>
      isLight
        ? 'border border-[#0B1325]/20 bg-white hover:bg-[#FDFCFB] text-[#0B1325] shadow-md'
        : 'border border-[rgba(184,199,230,0.40)] bg-[rgba(184,199,230,0.08)] hover:bg-[#0B1838] hover:border-[#0B1838] text-[#FFFFFF] shadow-lg',
    dragLabel: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#A8B8DA]',
  },

  // Private Advisory Section Tokens (Layer 9)
  privateAdvisory: {
    container: (isLight: boolean) =>
      isLight
        ? 'bg-[#FBF9F6] border-[#0B1325]/10 shadow-[0_-30px_70px_rgba(11,19,37,0.08)]'
        : 'bg-[#040A1C] border-[rgba(184,199,230,0.14)] shadow-[0_-30px_70px_rgba(1,4,14,0.72)]',
    videoOverlay: (_isLight: boolean) => 'bg-[#020617]/25',
    eyebrow: (_isLight: boolean) => 'text-[#B8C7E6] drop-shadow-[0_1px_6px_rgba(1,4,14,0.85)]',
    eyebrowLine: (_isLight: boolean) => 'bg-[#FFFFFF]/80 drop-shadow-sm',
    title: (_isLight: boolean) => 'text-[#FFFFFF] drop-shadow-[0_2px_12px_rgba(1,4,14,0.85)]',
    titleAccent: (_isLight: boolean) => 'text-[#E3EAF8] drop-shadow-[0_2px_12px_rgba(1,4,14,0.85)]',
    description: (_isLight: boolean) => 'text-[#F4F7FF] drop-shadow-[0_1px_8px_rgba(1,4,14,0.85)]',
    button: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/25 hover:border-[#0B1325]/60 shadow-lg'
        : 'bg-[#0B1838] text-[#FFFFFF] hover:bg-[#132659] border border-[rgba(255,255,255,0.18)] shadow-[0_20px_50px_rgba(1,4,14,0.6)]',
    confidentialText: (_isLight: boolean) => 'text-[#F4F7FF] drop-shadow-[0_1px_6px_rgba(1,4,14,0.85)]',
  },

  // Footer Tokens
  footer: {
    container: (isLight: boolean) =>
      isLight
        ? 'bg-[#FBF9F6] text-[#0B1325] border-[#0B1325]/10'
        : 'bg-[#040A1C] text-[#FFFFFF] border-[rgba(184,199,230,0.14)]',
    glow: (_isLight: boolean) => 'opacity-0',
    logoBorder: (isLight: boolean) =>
      isLight ? 'border-[#0B1325]/20 shadow-sm' : 'border-[rgba(184,199,230,0.24)]',
    brandTitle: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    brandTagline: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#A8B8DA]',
    exploreLink: (isLight: boolean) =>
      isLight
        ? 'text-[#0B1325] hover:text-[#0B1325]/70'
        : 'text-[#B8C7E6] hover:text-[#FFFFFF]',
    divider: (isLight: boolean) =>
      isLight ? 'border-[#0B1325]/10' : 'border-[rgba(184,199,230,0.14)]',
    colHeading: (isLight: boolean) =>
      isLight ? 'text-[#0B1325] font-semibold' : 'text-[#B8C7E6]',
    colList: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#A8B8DA]',
    colLink: (isLight: boolean) =>
      isLight ? 'hover:text-[#0B1325]' : 'hover:text-[#FFFFFF]',
    bottomText: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#A8B8DA]',
    legalLinks: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#A8B8DA]',
    legalDot: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]/20' : 'text-[rgba(184,199,230,0.40)]',
  },

  // Property Detail Page Tokens (CinematicPropertyDetail)
  propertyDetail: {
    pageBg: (isLight: boolean) =>
      isLight ? 'bg-[#FBF9F6] text-[#0B1325]' : 'bg-[#040A1C] text-[#FFFFFF]',
    backButton: (isLight: boolean) =>
      isLight
        ? 'bg-white/85 hover:bg-white text-[#0B1325] border border-[#0B1325]/20 shadow-md'
        : 'bg-[#020617]/60 hover:bg-[#020617]/90 text-[#B8C7E6] hover:text-[#FFFFFF] border border-[rgba(184,199,230,0.24)] shadow-lg',
    heroCard: (isLight: boolean) =>
      isLight
        ? 'bg-white/85 backdrop-blur-xl border border-[#0B1325]/15 shadow-xl text-[#0B1325]'
        : 'bg-[#020617]/65 sm:bg-[#020617]/55 backdrop-blur-xl border border-[rgba(184,199,230,0.24)] shadow-[0_20px_50px_rgba(1,4,14,0.6)] text-[#FFFFFF]',
    heroCardTag: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#B8C7E6]',
    heroCardTagLine: (isLight: boolean) =>
      isLight ? 'bg-[#0B1325]/40' : 'bg-[#FFFFFF]/60',
    heroCardDesc: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#F4F7FF]',
    heroCardButton1: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/20 shadow-sm'
        : 'bg-[rgba(184,199,230,0.08)] hover:bg-[#FFFFFF] text-[#FFFFFF] hover:text-[#0A1A3F] border border-[rgba(184,199,230,0.40)] hover:border-[#FFFFFF]',
    heroCardButton2: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/20 shadow-sm'
        : 'bg-transparent text-[#FFFFFF] border border-[rgba(227,234,248,0.45)] hover:bg-[#FFFFFF] hover:text-[#0A1A3F] hover:border-[#FFFFFF]',
    sectionContainer: (isLight: boolean) =>
      isLight
        ? 'bg-[#FBF9F6] border-t border-[#0B1325]/10 shadow-[0_-30px_70px_rgba(11,19,37,0.08)]'
        : 'bg-[#040A1C] border-t border-[rgba(184,199,230,0.14)] shadow-[0_-40px_100px_rgba(1,4,14,0.72)]',
    showcaseContainer: (isLight: boolean) =>
      isLight
        ? 'bg-[#FBF9F6] border-t border-[#0B1325]/10 shadow-[0_-30px_70px_rgba(11,19,37,0.08)]'
        : 'bg-[#060F28] border-t border-[rgba(184,199,230,0.14)] shadow-[0_-35px_80px_rgba(1,4,14,0.72)]',
    label: (isLight: boolean) =>
      isLight ? 'text-[#0B1325] font-semibold' : 'text-[#B8C7E6] font-medium',
    labelLine: (isLight: boolean) =>
      isLight ? 'bg-[#0B1325]/40' : 'bg-[#FFFFFF]/50',
    specs: (isLight: boolean) =>
      isLight ? 'text-[#1D263B] font-semibold' : 'text-[#A8B8DA] font-medium',
    price: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    description: (isLight: boolean) =>
      isLight ? 'text-[#1D263B] font-normal' : 'text-[#D3DDF2] font-normal',
    highlightItem: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    highlightDot: (isLight: boolean) =>
      isLight ? 'bg-[#0B1325]' : 'bg-[#FFFFFF]',
    showcaseTitle: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    enquiryCard: (isLight: boolean) =>
      isLight
        ? 'bg-white border border-[#0B1325]/15 shadow-xl text-[#0B1325]'
        : 'bg-[#0C1B45] border border-[rgba(184,199,230,0.24)] shadow-[0_25px_80px_rgba(1,4,14,0.72)] text-[#FFFFFF]',
    enquiryBadge: (isLight: boolean) =>
      isLight
        ? 'bg-white text-[#0B1325] border border-[#0B1325]/15 shadow-sm'
        : 'bg-[rgba(184,199,230,0.08)] border-[rgba(184,199,230,0.35)] text-[#B8C7E6]',
    enquiryTitle: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    enquiryDesc: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#D3DDF2]',
    formLabel: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#B8C7E6]',
    formInput: (isLight: boolean) =>
      isLight
        ? 'bg-[#FBF9F6] border border-[#0B1325]/15 text-[#0B1325] placeholder:text-[#6B6661]/60 focus:border-[#0B1325]'
        : 'bg-[rgba(184,199,230,0.06)] border border-[rgba(184,199,230,0.24)] text-[#FFFFFF] placeholder:text-[#8A9BBE] focus:border-[#FFFFFF] focus:ring-2 focus:ring-[rgba(255,255,255,0.25)]',
    formTargetContext: (isLight: boolean) =>
      isLight
        ? 'bg-[#F5F2EC] border border-[#0B1325]/15 text-[#0B1325]'
        : 'bg-[rgba(184,199,230,0.08)] border border-[rgba(184,199,230,0.35)] text-[#B8C7E6]',
    formButton: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/25 shadow-md'
        : 'bg-[#0B1838] text-[#FFFFFF] hover:bg-[#132659] border border-[rgba(255,255,255,0.18)] shadow-[0_20px_50px_rgba(1,4,14,0.6)]',
  },

  // Collection Country Page Tokens (/collection/[country])
  collectionCountry: {
    pageBg: (isLight: boolean) =>
      isLight ? 'bg-[#FBF9F6] text-[#0B1325]' : 'bg-[#040A1C] text-[#FFFFFF]',
    backButton: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/15 shadow-sm'
        : 'bg-[#020617]/70 hover:bg-[#020617]/90 backdrop-blur-md border border-[rgba(184,199,230,0.24)] text-[#B8C7E6] hover:text-[#FFFFFF]',
    sectionContainer: (isLight: boolean) =>
      isLight
        ? 'bg-[#FBF9F6] border-t border-[#0B1325]/10 shadow-[0_-30px_70px_rgba(11,19,37,0.08)]'
        : 'bg-[#040A1C] shadow-[0_-40px_100px_rgba(1,4,14,0.72)] border-t border-[rgba(184,199,230,0.14)]',
    tag: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#B8C7E6]',
    tagLine: (isLight: boolean) =>
      isLight ? 'bg-[#0B1325]/40' : 'bg-[#FFFFFF]/60',
    heading: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    subheading: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#A8B8DA]',
    description: (isLight: boolean) =>
      isLight ? 'text-[#1D263B]' : 'text-[#D3DDF2]',
    videoFrame: (isLight: boolean) =>
      isLight
        ? 'border border-[#0B1325]/15 shadow-xl bg-black'
        : 'border border-[rgba(184,199,230,0.24)] shadow-[0_20px_60px_rgba(1,4,14,0.6)] bg-[#020617]',
    cardStageFrame: (isLight: boolean) =>
      isLight
        ? 'border border-[#0B1325]/15 bg-white shadow-xl'
        : 'border border-[rgba(184,199,230,0.24)] bg-[#0C1B45] shadow-[0_25px_80px_rgba(1,4,14,0.72)]',
    cardItem: (isLight: boolean) =>
      isLight ? 'bg-white text-[#0B1325]' : 'bg-[#0C1B45] text-[#FFFFFF]',
    cardBadge: (isLight: boolean) =>
      isLight
        ? 'bg-white/95 text-[#0B1325] border border-[#0B1325]/15 shadow-sm'
        : 'bg-[#020617]/80 backdrop-blur-md border border-[rgba(184,199,230,0.35)] text-[#F4F7FF]',
    cardBadgeSecondary: (isLight: boolean) =>
      isLight
        ? 'bg-white/95 text-[#6B6661] border border-[#0B1325]/15 shadow-sm'
        : 'bg-[#020617]/80 backdrop-blur-md border border-[rgba(184,199,230,0.35)] text-[#F4F7FF]',
    cardPrice: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    cardSpecs: (isLight: boolean) =>
      isLight ? 'text-[#6B6661] border-[#0B1325]/10' : 'text-[#A8B8DA] border-[rgba(184,199,230,0.14)]',
    cardDesc: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#D3DDF2]',
    cardHighlightTag: (isLight: boolean) =>
      isLight
        ? 'bg-[#F5F2EC] border border-[#0B1325]/10 text-[#1D263B]'
        : 'bg-[rgba(184,199,230,0.08)] border border-[rgba(184,199,230,0.14)] text-[#D3DDF2]',
    cardHighlightIcon: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#B8C7E6]',
    exploreButton: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/20 shadow-sm'
        : 'bg-transparent text-[#FFFFFF] border border-[rgba(227,234,248,0.45)] hover:bg-[#FFFFFF] hover:text-[#0A1A3F] hover:border-[#FFFFFF] shadow-[0_20px_50px_rgba(1,4,14,0.6)]',
    detailsButton: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/20 shadow-sm'
        : 'bg-[rgba(184,199,230,0.08)] hover:bg-[rgba(11,24,56,0.85)] border border-[rgba(184,199,230,0.24)] hover:border-[rgba(255,255,255,0.45)] text-[#FFFFFF] hover:text-[#FFFFFF]',
    dialogContent: (isLight: boolean) =>
      isLight
        ? 'bg-white text-[#0B1325] border border-[#0B1325]/15 shadow-2xl'
        : 'bg-[#0C1B45] text-[#FFFFFF] border border-[rgba(184,199,230,0.24)] shadow-[0_25px_80px_rgba(1,4,14,0.72)]',
    dialogClose: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#F5F2EC] text-[#0B1325] border border-[#0B1325]/20 shadow-md'
        : 'bg-[#020617]/70 hover:bg-[#020617] text-[#FFFFFF] border border-[rgba(184,199,230,0.24)]',
    inquiryCard: (isLight: boolean) =>
      isLight
        ? 'bg-white border border-[#0B1325]/15 shadow-xl text-[#0B1325]'
        : 'bg-[#0C1B45] border border-[rgba(184,199,230,0.24)] shadow-[0_25px_80px_rgba(1,4,14,0.72)] text-[#FFFFFF]',
    inquiryBadge: (isLight: boolean) =>
      isLight
        ? 'bg-white text-[#0B1325] border border-[#0B1325]/15 shadow-sm'
        : 'bg-[rgba(184,199,230,0.08)] border border-[rgba(184,199,230,0.35)] text-[#B8C7E6]',
    inquiryLabel: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#B8C7E6]',
    inquiryIcon: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#B8C7E6]',
    inquiryInput: (isLight: boolean) =>
      isLight
        ? 'bg-[#FDFCFB] border border-[#0B1325]/15 text-[#0B1325] placeholder-[#6B6661]/60 focus:border-[#0B1325]'
        : 'bg-[rgba(184,199,230,0.06)] border border-[rgba(184,199,230,0.24)] focus:border-[#FFFFFF] focus:ring-2 focus:ring-[rgba(255,255,255,0.25)] text-[#FFFFFF] placeholder-[#8A9BBE]',
    inquiryButton: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/25 shadow-md'
        : 'bg-transparent text-[#FFFFFF] border border-[rgba(227,234,248,0.45)] hover:bg-[#FFFFFF] hover:text-[#0A1A3F] hover:border-[#FFFFFF] shadow-[0_20px_50px_rgba(1,4,14,0.6)]',
    footerSection: (isLight: boolean) =>
      isLight ? 'bg-[#FBF9F6] border-t border-[#0B1325]/10' : 'bg-[#040A1C] border-t border-[rgba(184,199,230,0.14)]',
  },

  // Service Detail Page Tokens (/services/[slug])
  serviceDetail: {
    pageBg: (isLight: boolean) =>
      isLight ? 'bg-[#FBF9F6] text-[#0B1325]' : 'bg-[#040A1C] text-[#FFFFFF]',
    backButton: (isLight: boolean) =>
      isLight
        ? 'text-[#6B6661] hover:text-[#0B1325] hover:bg-[#0B1325]/5'
        : 'text-[var(--accent)] hover:text-[#FFFFFF] hover:bg-[rgba(184,199,230,0.08)]',
    sectionContainer: (isLight: boolean) =>
      isLight
        ? 'bg-[#FBF9F6] border-t border-[#0B1325]/10 shadow-[0_-30px_70px_rgba(11,19,37,0.08)]'
        : 'bg-[#040A1C] border-t border-[rgba(184,199,230,0.14)] shadow-[0_-30px_70px_rgba(1,4,14,0.72)]',
    tag: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#B8C7E6]',
    tagLine: (isLight: boolean) =>
      isLight ? 'bg-[#0B1325]/40' : 'bg-[#FFFFFF]/60',
    heading: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    subheading: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#E3EAF8]/90',
    description: (isLight: boolean) =>
      isLight ? 'text-[#1D263B]' : 'text-[#D3DDF2]',
    consultButton: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/25 shadow-sm'
        : 'bg-[#0B1838] text-[#FFFFFF] hover:bg-[#132659] border border-[rgba(255,255,255,0.18)] shadow-[0_20px_50px_rgba(1,4,14,0.6)]',
    exploreButton: (isLight: boolean) =>
      isLight
        ? 'bg-white/80 hover:bg-white text-[#0B1325] border border-[#0B1325]/20 shadow-sm'
        : 'border-[rgba(184,199,230,0.24)] hover:border-[#FFFFFF] text-[#FFFFFF] hover:bg-[rgba(184,199,230,0.12)]',
    focusCard: (isLight: boolean) =>
      isLight
        ? 'bg-white border border-[#0B1325]/15 shadow-xl text-[#0B1325]'
        : 'bg-[#0C1B45] border border-[rgba(184,199,230,0.24)] text-[#FFFFFF] shadow-[0_20px_50px_rgba(1,4,14,0.6)]',
    focusIconWrap: (isLight: boolean) =>
      isLight
        ? 'bg-white border border-[#0B1325]/15'
        : 'bg-[#020617]/50 border border-[rgba(184,199,230,0.24)]',
    focusCheckCircle: (isLight: boolean) =>
      isLight
        ? 'bg-[#0B1325]/5 border border-[#0B1325]/20 text-[#0B1325]'
        : 'bg-[rgba(184,199,230,0.08)] border border-[rgba(184,199,230,0.35)] text-[#B8C7E6]',
    focusItemText: (isLight: boolean) =>
      isLight ? 'text-[#1D263B]' : 'text-[#D3DDF2]',
    focusDivider: (isLight: boolean) =>
      isLight ? 'border-[#0B1325]/10' : 'border-[rgba(184,199,230,0.14)]',
    focusSubtext: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#A8B8DA]',
    scrollPrompt: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#A8B8DA]',
    propertiesSection: (isLight: boolean) =>
      isLight
        ? 'bg-[#FBF9F6] border-t border-[#0B1325]/10 shadow-[0_-30px_70px_rgba(11,19,37,0.08)]'
        : 'bg-[#030818] border-t border-[rgba(184,199,230,0.14)] shadow-[0_-30px_70px_rgba(1,4,14,0.72)]',
    propertyCard: (isLight: boolean) =>
      isLight
        ? 'bg-white border border-[#0B1325]/15 shadow-xl hover:shadow-2xl'
        : 'bg-[#0C1B45] border border-[rgba(184,199,230,0.24)] shadow-[0_25px_60px_rgba(1,4,14,0.72)] hover:shadow-[0_20px_50px_rgba(1,4,14,0.6)]',
    propertyBadge: (isLight: boolean) =>
      isLight
        ? 'bg-white/95 text-[#0B1325] border border-[#0B1325]/15 shadow-sm'
        : 'bg-[#020617]/80 backdrop-blur-md border border-[rgba(184,199,230,0.35)] text-[#F4F7FF]',
    propertyBadgeSecondary: (isLight: boolean) =>
      isLight
        ? 'bg-white/95 text-[#6B6661] border border-[#0B1325]/15 shadow-sm'
        : 'bg-[#020617]/80 backdrop-blur-md border border-[rgba(184,199,230,0.35)] text-[#F4F7FF]',
    propertyViewBtn: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/20 shadow-md'
        : 'bg-[rgba(184,199,230,0.08)] group-hover:bg-[#FFFFFF] text-[#FFFFFF] group-hover:text-[#0A1A3F] border border-[rgba(184,199,230,0.40)] group-hover:border-[#FFFFFF]',
    deliverablesSection: (isLight: boolean) =>
      isLight
        ? 'bg-[#FBF9F6] border-t border-[#0B1325]/10 shadow-[0_-30px_70px_rgba(11,19,37,0.08)]'
        : 'bg-[#040A1C] border-t border-[rgba(184,199,230,0.14)] shadow-[0_-30px_70px_rgba(1,4,14,0.72)]',
    deliverableCard: (isLight: boolean) =>
      isLight
        ? 'bg-white border border-[#0B1325]/15 shadow-md hover:border-[#0B1325]/40 text-[#0B1325]'
        : 'bg-[#0C1B45] border border-[rgba(184,199,230,0.24)] hover:border-[rgba(255,255,255,0.45)] text-[#FFFFFF] shadow-lg',
    deliverablePillarLabel: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#A8B8DA] group-hover:text-[#B8C7E6]',
    deliverableDetail: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#D3DDF2]',
    enquireButton: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/25 shadow-md'
        : 'bg-[#0B1838] text-[#FFFFFF] hover:bg-[#132659] border border-[rgba(255,255,255,0.18)] shadow-[0_20px_50px_rgba(1,4,14,0.6)]',
    nextButton: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/20 shadow-sm'
        : 'border-[rgba(184,199,230,0.24)] hover:border-[#FFFFFF] text-[#FFFFFF] hover:text-[#E3EAF8] hover:bg-[rgba(184,199,230,0.08)]',
  },

  // Contact Page Tokens (/contact)
  contact: {
    pageBg: (isLight: boolean) =>
      isLight ? 'bg-[#FBF9F6] text-[#0B1325]' : 'bg-[#040A1C] text-[#FFFFFF]',
    monogramBadge: (isLight: boolean) =>
      isLight
        ? 'border border-[#0B1325]/15 bg-white shadow-sm'
        : 'border border-[rgba(184,199,230,0.35)] bg-[rgba(184,199,230,0.08)] shadow-[0_20px_50px_rgba(1,4,14,0.6)]',
    monogramColor: (isLight: boolean) =>
      isLight ? '#0B1325' : '#B8C7E6',
    tagLine: (isLight: boolean) =>
      isLight ? 'bg-[#0B1325]/30' : 'bg-[#FFFFFF]/60',
    tag: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#B8C7E6]',
    heading: (isLight: boolean) =>
      isLight ? 'text-[#0B1325]' : 'text-[#FFFFFF]',
    subheading: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#D3DDF2]',
    formCard: (isLight: boolean) =>
      isLight
        ? 'bg-white border border-[#0B1325]/15 shadow-xl text-[#0B1325]'
        : 'border border-[rgba(184,199,230,0.24)] bg-[#0C1B45]/90 shadow-[0_25px_60px_rgba(1,4,14,0.6)]',
    label: (isLight: boolean) =>
      isLight ? 'text-[#6B6661]' : 'text-[#B8C7E6]',
    input: (isLight: boolean) =>
      isLight
        ? 'bg-[#FAF6F0] border border-[#0B1325]/20 text-[#0B1325] placeholder-[#6B6661]/60 focus:border-[#0B1325]'
        : 'bg-[rgba(184,199,230,0.06)] border border-[rgba(184,199,230,0.24)] text-[#FFFFFF] placeholder:text-[#8A9BBE] focus:border-[#FFFFFF] focus:ring-2 focus:ring-[rgba(255,255,255,0.25)]',
    dropdownMenu: (isLight: boolean) =>
      isLight
        ? 'bg-white border border-[#0B1325]/15 shadow-2xl text-[#0B1325]'
        : 'bg-[#0C1B45] border border-[rgba(184,199,230,0.24)] text-[#FFFFFF] shadow-2xl',
    dropdownItem: (isLight: boolean) =>
      isLight
        ? 'text-[#0B1325] hover:bg-[#F5F2EC]'
        : 'text-[#F4F7FF] hover:bg-[rgba(184,199,230,0.08)] hover:text-[#FFFFFF]',
    submitButton: (isLight: boolean) =>
      isLight
        ? 'bg-white hover:bg-[#FDFCFB] text-[#0B1325] border border-[#0B1325]/25 shadow-md'
        : 'bg-[#0B1838] text-[#FFFFFF] hover:bg-[#132659] border border-[rgba(255,255,255,0.18)] shadow-[0_20px_50px_rgba(1,4,14,0.6)]',
  },
}
