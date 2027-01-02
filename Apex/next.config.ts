import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: false,
  },
  transpilePackages: ['gsap'],
  allowedDevOrigins: ['localhost:3000', '*.trycloudflare.com'],
  experimental: {
    middlewareClientMaxBodySize: '500mb',
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: '*.cloudflare.com' },
      { protocol: 'https', hostname: '*.r2.cloudflarestorage.com' },
      { protocol: 'https', hostname: '*.r2.dev' },
      { protocol: 'https', hostname: 'media.apexpacificholdings.com' },
    ],
  },
  redirects: async () => [
    {
      source: '/privacy',
      destination: '/privacy-policy',
      permanent: true,
    },
    {
      source: '/destinations/uae',
      destination: '/collection/dubai',
      permanent: true,
    },
    {
      source: '/destinations/thailand',
      destination: '/collection/thailand',
      permanent: true,
    },
    {
      source: '/destinations/malaysia',
      destination: '/collection/malaysia',
      permanent: true,
    },
    {
      source: '/destinations/australia',
      destination: '/collection/australia',
      permanent: true,
    },
    {
      source: '/destinations/georgia',
      destination: '/collection/georgia',
      permanent: true,
    },
    // Admin underscore -> hyphen CMS alias redirects
    {
      source: '/admin/homepage_video',
      destination: '/admin/homepage-video',
      permanent: false,
    },
    {
      source: '/admin/space_in_round',
      destination: '/admin/space-in-round',
      permanent: false,
    },
    {
      source: '/admin/one_team',
      destination: '/admin/one-team',
      permanent: false,
    },
    {
      source: '/admin/collection_media',
      destination: '/admin/collection-media',
      permanent: false,
    },
    // Redirect /destinations → /collection
    {
      source: '/destinations',
      destination: '/collection',
      permanent: true,
    },
    // Redirect old /properties/[country]/[slug] → /collection/[country]/[slug]
    {
      source: '/properties/:country/:slug',
      destination: '/collection/:country/:slug',
      permanent: true,
    },
    // Redirect old /properties/[slug] → /collection (best-effort, can't know country)
    {
      source: '/properties/:slug',
      destination: '/collection',
      permanent: false,
    },
    // Redirect /properties → /collection
    {
      source: '/properties',
      destination: '/collection',
      permanent: true,
    },
    // Redirect /residences → /collection
    {
      source: '/residences',
      destination: '/collection',
      permanent: true,
    },
    {
      source: '/residences/:slug',
      destination: '/collection',
      permanent: false,
    },
    {
      source: '/privacy',
      destination: '/privacy-policy',
      permanent: true,
    },
    {
      source: '/communities',
      destination: '/#collection',
      permanent: true,
    },
    {
      source: '/enquire',
      destination: '/contact',
      permanent: true,
    },
    {
      source: '/enquiry',
      destination: '/contact',
      permanent: true,
    },
  ],
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
        { key: 'X-Frame-Options',         value: 'DENY' },
        { key: 'X-Content-Type-Options',  value: 'nosniff' },
        { key: 'Referrer-Policy',         value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy',      value: 'camera=(), microphone=(), geolocation=()' },
        {
          key: 'Content-Security-Policy',
          value: [
            "default-src 'self'",
            "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://www.googletagmanager.com https://cdnjs.cloudflare.com https://cdn.tailwindcss.com https://code.iconify.design https://cdn.jsdelivr.net",
            "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
            "font-src 'self' https://cdn.jsdelivr.net data:",
            "img-src 'self' data: blob: https://www.google.com https://*.google-analytics.com https://*.googletagmanager.com https://images.unsplash.com https://*.cloudflare.com https://*.r2.cloudflarestorage.com https://*.r2.dev https://media.apexpacificholdings.com https://cdn.21st.dev https://cdn.jsdelivr.net",
            "media-src 'self' data: blob: https://images.unsplash.com https://*.cloudflare.com https://*.r2.cloudflarestorage.com https://*.r2.dev https://media.apexpacificholdings.com",
            "connect-src 'self' https://www.google.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.r2.cloudflarestorage.com https://*.r2.dev https://media.apexpacificholdings.com https://cdn.jsdelivr.net",
            "worker-src 'self' blob:",
            "frame-src 'self' data: blob: about: https://maps.google.com https://www.google.com https://www.openstreetmap.org",
            "frame-ancestors 'none'",
          ].join('; '),
        },
      ],
    },
    {
      source: '/api/admin/data-management/documents/:id/download',
      headers: [
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Content-Security-Policy', value: "default-src 'self'; frame-ancestors 'self'" },
      ],
    },
  ],
}

export default nextConfig
