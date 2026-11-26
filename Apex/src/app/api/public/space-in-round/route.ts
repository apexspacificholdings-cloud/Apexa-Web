import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET() {
  try {
    const properties = await db.property.findMany({
      where: {
        isPublished: true,
        isPubliclyVisible: true,
        isArchived: false,
        isSpaceInRound: true,
      },
      orderBy: {
        spaceOrder: 'asc',
      },
      include: {
        country: {
          select: {
            slug: true,
            name: true,
            displayName: true,
          },
        },
        services: {
          include: {
            service: {
              select: {
                id: true,
                slug: true,
                name: true,
              },
            },
          },
          take: 1,
        },
        images: {
          orderBy: { order: 'asc' },
        },
      },
    })

    const data = properties.map((p) => {
      const countrySlug = p.country?.slug || 'dubai'
      const firstService = p.services[0]?.service
      const displayImage = p.spaceRoundImage || p.mainImage || p.images[0]?.url || ''
      const rawLabel = (p.cardLabel || '').trim()
      const cleanLabel = rawLabel && rawLabel.toUpperCase() !== 'BATH' ? rawLabel : p.name.toUpperCase()
      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        cardLabel: cleanLabel,
        tagline: p.tagline,
        shortDescription: p.shortDescription,
        description: p.description,
        type: p.type,
        beds: p.beds,
        baths: p.baths,
        area: p.area,
        price: p.price,
        city: p.cityName || '',
        country: p.country?.displayName || p.country?.name || '',
        locationLine: p.locationLine,
        mainImage: displayImage,
        image: displayImage,
        mainVideoUrl: p.mainVideoUrl,
        gallery: p.images.map((img) => img.url),
        layoutVariant: p.layoutVariant,
        href: `/collection/${countrySlug}/${p.slug}`,
        services: firstService ? [firstService] : [],
      }
    })

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error in /api/public/space-in-round:', error)
    return NextResponse.json({ error: 'Failed to fetch space in round properties' }, { status: 500 })
  }
}
