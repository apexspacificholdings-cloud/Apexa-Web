import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // ── Sapphire Royal Architectural Luxury Palette ────
        midnight: {
          DEFAULT: '#040A1C',
          50: '#060F28',
          100: '#071230',
          200: '#0C1B45',
          300: '#112659',
          400: '#1A3AA6',
        },
        navy: {
          DEFAULT: '#071230',
          light: '#0C1B45',
          card: '#0C1B45',
          overlay: 'rgba(4, 10, 28, 0.86)',
        },
        obsidian: {
          DEFAULT: '#040A1C',
          50: '#060F28',
          100: '#071230',
          200: '#0C1B45',
          300: '#112659',
          400: '#1A3AA6',
        },
        // Restrained Silver & Titanium
        silver: {
          DEFAULT: '#D3DDF2',
          light: '#FFFFFF',
          dark: '#A8B8DA',
          muted: '#8A9BBE',
        },
        titanium: {
          DEFAULT: '#D3DDF2',
          light: '#FFFFFF',
          dark: '#A8B8DA',
          muted: '#8A9BBE',
        },
        // Sapphire Royal Glacier
        glacier: {
          DEFAULT: '#B8C7E6',
          light: '#E3EAF8',
          steel: '#8EA2C6',
          muted: 'rgba(184, 199, 230, 0.12)',
        },
        steelblue: {
          DEFAULT: '#1A3AA6',
          light: '#2148C8',
          dark: '#12286A',
          muted: 'rgba(33, 72, 200, 0.35)',
        },
        // Cool Ivory & White typography
        ivory: {
          DEFAULT: '#FFFFFF',
          off: '#F4F7FF',
        },
        diamond: {
          DEFAULT: '#FFFFFF',
          off: '#F4F7FF',
        },
        steel: {
          DEFAULT: '#A8B8DA',
          dark: '#8A9BBE',
        },
        slate: {
          DEFAULT: '#071230',
          card: '#0C1B45',
          overlay: 'rgba(4, 10, 28, 0.86)',
        },
      },
      fontFamily: {
        display: ['var(--font-serif-display)', 'Bodoni Moda', 'Georgia', 'serif'],
        'font-display': ['var(--font-serif-display)', 'Bodoni Moda', 'Georgia', 'serif'],
        heading: ['var(--font-serif-display)', 'Bodoni Moda', 'Georgia', 'serif'],
        'font-heading': ['var(--font-serif-display)', 'Bodoni Moda', 'Georgia', 'serif'],
        serif: ['var(--font-serif-display)', 'Bodoni Moda', 'Georgia', 'serif'],
        'font-serif': ['var(--font-serif-display)', 'Bodoni Moda', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'var(--font-inter)', '-apple-system', 'BlinkMacSystemFont', 'SF Pro Text', 'Inter', 'system-ui', 'sans-serif'],
        body: ['var(--font-body)', 'var(--font-inter)', '-apple-system', 'BlinkMacSystemFont', 'SF Pro Text', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'DM Mono', 'monospace'],
      },
      fontSize: {
        'display-2xl': ['clamp(3.5rem, 8vw, 7rem)', { lineHeight: '0.95', letterSpacing: '-0.03em' }],
        'display-xl': ['clamp(2.75rem, 6vw, 5.5rem)', { lineHeight: '0.95', letterSpacing: '-0.025em' }],
        'display-lg': ['clamp(2rem, 4vw, 3.75rem)', { lineHeight: '1', letterSpacing: '-0.02em' }],
        'display-md': ['clamp(1.5rem, 3vw, 2.5rem)', { lineHeight: '1.1', letterSpacing: '-0.015em' }],
        'display-sm': ['clamp(1.125rem, 2vw, 1.5rem)', { lineHeight: '1.2', letterSpacing: '-0.01em' }],
        'label-lg': ['0.875rem', { lineHeight: '1', letterSpacing: '0.12em' }],
        'label-md': ['0.75rem', { lineHeight: '1', letterSpacing: '0.15em' }],
        'label-sm': ['0.6875rem', { lineHeight: '1', letterSpacing: '0.18em' }],
      },
      spacing: {
        'section': 'clamp(5rem, 10vw, 9rem)',
        'section-sm': 'clamp(3rem, 6vw, 5rem)',
        'gutter': 'clamp(1.5rem, 5vw, 4rem)',
      },
      maxWidth: {
        'container': '1440px',
        'content': '1200px',
        'narrow': '760px',
      },
      transitionTimingFunction: {
        'premium': 'cubic-bezier(0.25, 0.1, 0.25, 1)',
        'entry': 'cubic-bezier(0.0, 0.0, 0.2, 1)',
        'exit': 'cubic-bezier(0.4, 0.0, 1, 1)',
      },
      transitionDuration: {
        '400': '400ms',
        '600': '600ms',
        '800': '800ms',
      },
      animation: {
        'marquee': 'marquee 28s linear infinite',
        'marquee-reverse': 'marquee-reverse 28s linear infinite',
        'fade-up': 'fadeUp 0.7s cubic-bezier(0.25, 0.1, 0.25, 1) forwards',
        'fade-in': 'fadeIn 0.6s cubic-bezier(0.25, 0.1, 0.25, 1) forwards',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        'marquee-reverse': {
          '0%': { transform: 'translateX(-50%)' },
          '100%': { transform: 'translateX(0%)' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(24px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}

export default config
