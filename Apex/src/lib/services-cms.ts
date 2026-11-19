import { db } from '@/lib/db'
import { isMissingCmsExtensionError } from '@/lib/mediaAssetStore'

export interface ServiceDeliverable {
  title: string
  detail: string
}

export interface ServiceItem {
  id: string
  number: string
  slug: string
  title: string
  subtitle: string
  tagline: string
  description: string
  heroDescription: string
  image: string
  videoUrl?: string | null
  deliverablesVideoUrl?: string | null
  deliverablesImageUrl?: string | null
  deliverablesSubtitle?: string | null
  deliverablesBannerHeading?: string | null
  deliverablesBannerSubtext?: string | null
  deliverablesBannerEyebrow?: string | null
  iconType: 'villa' | 'sky' | 'commercial'
  route: string
  architecturalFocus: string[]
  deliverables: ServiceDeliverable[]
}

export function inferServiceIconType(slug: string): ServiceItem['iconType'] {
  if (slug.includes('villa')) return 'villa'
  if (slug.includes('sky') || slug.includes('waterfront')) return 'sky'
  return 'commercial'
}

function normalizeDeliverables(raw: unknown): ServiceDeliverable[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const record = item as Record<string, unknown>
      const title = typeof record.title === 'string' ? record.title.trim() : ''
      const detailRaw =
        typeof record.detail === 'string'
          ? record.detail
          : typeof record.description === 'string'
            ? record.description
            : ''
      const detail = detailRaw.trim()
      if (!title && !detail) return null
      return { title, detail }
    })
    .filter((entry): entry is ServiceDeliverable => entry !== null)
}

function normalizeFocusList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
}

export function mapDbServiceToItem(row: {
  id: string
  slug: string
  name: string
  subtitle: string | null
  tagline: string | null
  description: string | null
  heroDescription: string | null
  image: string | null
  videoUrl?: string | null
  deliverablesVideoUrl?: string | null
  deliverablesImageUrl?: string | null
  deliverablesSubtitle?: string | null
  deliverablesBannerHeading?: string | null
  deliverablesBannerSubtext?: string | null
  deliverablesBannerEyebrow?: string | null
  displayOrder: number
  architecturalFocus?: unknown
  deliverables?: unknown
}, indexFallback = 0): ServiceItem {
  const ord = row.displayOrder || indexFallback + 1
  return {
    id: row.id,
    number: ord < 10 ? `0${ord}` : `${ord}`,
    slug: row.slug,
    title: row.name,
    subtitle: row.subtitle || '',
    tagline: row.tagline || '',
    description: row.description || '',
    heroDescription: row.heroDescription || row.description || '',
    image: row.image || '',
    videoUrl: row.videoUrl || null,
    deliverablesVideoUrl: (row as any).deliverablesVideoUrl || null,
    deliverablesImageUrl: (row as any).deliverablesImageUrl || null,
    deliverablesSubtitle: (row as any).deliverablesSubtitle || 'Four pillars. One uncompromising standard.',
    deliverablesBannerHeading: (row as any).deliverablesBannerHeading || 'Architecture is only the beginning.',
    deliverablesBannerSubtext: (row as any).deliverablesBannerSubtext || 'Discover our approach to luxury residences.',
    deliverablesBannerEyebrow: (row as any).deliverablesBannerEyebrow || 'BEYOND THE ORDINARY',
    iconType: inferServiceIconType(row.slug),
    route: `/services/${row.slug}`,
    architecturalFocus: normalizeFocusList(row.architecturalFocus),
    deliverables: normalizeDeliverables(row.deliverables),
  }
}

export async function fetchPublishedServicesFromDb(): Promise<ServiceItem[]> {
  try {
    const rows = await db.serviceCategory.findMany({
      where: { isPublished: true },
      orderBy: { displayOrder: 'asc' },
    })

    // Self-healing: hydrate newly added columns if Prisma Client doesn't select them
    if (rows.length > 0 && (rows[0] as any).deliverablesVideoUrl === undefined) {
      try {
        const rawRows = await db.$queryRawUnsafe<any[]>(
          `SELECT "id", "deliverablesVideoUrl", "deliverablesImageUrl", "deliverablesSubtitle", "deliverablesBannerHeading", "deliverablesBannerSubtext", "deliverablesBannerEyebrow" 
           FROM "ServiceCategory"`
        )
        const rawMap = new Map(rawRows.map((r) => [r.id, r]))
        for (const row of rows) {
          const extra = rawMap.get(row.id)
          if (extra) Object.assign(row, extra)
        }
      } catch (sqlErr) {
        console.warn('[services-cms] raw SQL list hydrate notice:', sqlErr)
      }
    }

    return rows.map((row, idx) => mapDbServiceToItem(row as any, idx))
  } catch (error) {
    console.error('Failed to load published services:', error)
    return []
  }
}

export async function fetchServiceBySlugFromDb(slug: string) {
  try {
    const service = await db.serviceCategory.findUnique({
      where: { slug },
      include: {
        properties: {
          include: {
            property: {
              include: {
                images: { orderBy: { order: 'asc' as const } },
                country: true,
              },
            },
          },
        },
      },
    })

    if (!service) return null

    // Self-healing: if Prisma Client in-memory instance lacks newly added columns, hydrate from direct SQL
    if ((service as any).deliverablesVideoUrl === undefined) {
      try {
        const rawRows = await db.$queryRawUnsafe<any[]>(
          `SELECT "deliverablesVideoUrl", "deliverablesImageUrl", "deliverablesSubtitle", "deliverablesBannerHeading", "deliverablesBannerSubtext", "deliverablesBannerEyebrow" 
           FROM "ServiceCategory" WHERE "id" = $1 LIMIT 1`,
          service.id
        )
        if (rawRows && rawRows[0]) {
          Object.assign(service, rawRows[0])
        }
      } catch (sqlErr) {
        console.warn('[services-cms] raw SQL hydrate notice:', sqlErr)
      }
    }

    return service
  } catch (error) {
    console.error(`Failed to load service "${slug}":`, error)
    return null
  }
}
