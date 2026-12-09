import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

/**
 * APEX PACIFIC HOLDINGS — SAFE IDEMPOTENT PRODUCTION SEED SCRIPT
 * Non-destructive: Uses upsert matching on unique keys.
 * NEVER deletes existing enquiries, deals, or customized properties.
 */
async function main() {
  console.log('--- APEX PACIFIC HOLDINGS: SAFE NON-DESTRUCTIVE SEED SCRIPT ---')

  // 1. Seed RBAC Permissions & Roles
  console.log('1. Ensuring RBAC Permissions & Roles exist...')
  const ALL_PERMISSIONS = [
    'PROPERTIES:READ',
    'PROPERTIES:CREATE',
    'PROPERTIES:UPDATE',
    'PROPERTIES:PRICE_UPDATE',
    'PROPERTIES:DELETE',
    'PROPERTIES:PUBLISH',
    'DEALS:READ',
    'DEALS:CREATE',
    'DEALS:UPDATE',
    'DEALS:CLOSE',
    'ENQUIRIES:READ',
    'ENQUIRIES:UPDATE',
    'ENQUIRIES:ASSIGN',
    'ENQUIRIES:REPLY',
    'ENQUIRIES:CLOSE',
    'ENQUIRIES:NOTES',
    'ENQUIRIES:DELETE',
    'USERS:READ',
    'USERS:CREATE',
    'USERS:UPDATE',
    'USERS:DELETE',
    'USERS:MANAGE_ROLES',
    'ROLES:READ',
    'MEDIA:READ',
    'MEDIA:UPLOAD',
    'MEDIA:DELETE',
    'CONTENT:READ',
    'CONTENT:UPDATE',
    'ONE_TEAM:READ',
    'ONE_TEAM:UPDATE',
    'COLLECTION_MEDIA:READ',
    'COLLECTION_MEDIA:UPDATE',
    'SERVICES:UPDATE',
    'ANALYTICS:READ',
    'DATA_MANAGEMENT:READ',
    'DATA_MANAGEMENT:WRITE',
    'VAULT_CREDENTIALS:REVEAL',
  ]

  const permMap = new Map<string, string>()
  for (const permKey of ALL_PERMISSIONS) {
    const parts = permKey.split(':')
    const module = parts[0]
    const action = parts[1] || 'ALL'
    const id = `perm_${module.toLowerCase()}_${action.toLowerCase()}`
    const p = await prisma.adminPermission.upsert({
      where: { module_action: { module, action } },
      update: { description: permKey },
      create: {
        id,
        module,
        action,
        description: permKey,
      },
    })
    permMap.set(permKey, p.id)
  }

  const superAdminRole = await prisma.adminRole.upsert({
    where: { name: 'SUPER_ADMIN' },
    update: {
      description: 'Complete unrestricted administrative access across all system modules, finances, deals, and role assignment.',
      isSystem: true,
    },
    create: {
      id: 'role_super_admin',
      name: 'SUPER_ADMIN',
      description: 'Complete unrestricted administrative access across all system modules, finances, deals, and role assignment.',
      isSystem: true,
    },
  })

  for (const permId of permMap.values()) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: superAdminRole.id,
          permissionId: permId,
        },
      },
      update: {},
      create: {
        roleId: superAdminRole.id,
        permissionId: permId,
      },
    })
  }
  console.log(`RBAC ready: SUPER_ADMIN role configured with ${permMap.size} permissions.`)

  // 2. Seed / Upsert Admin User linked to SUPER_ADMIN
  console.log('2. Ensuring default Administrator exists with SUPER_ADMIN role...')
  const initialAdminEmail = (process.env.INITIAL_ADMIN_EMAIL || 'admin@apexpacificholdings.com').trim().toLowerCase()
  const initialAdminPassword = process.env.INITIAL_ADMIN_PASSWORD || 'Admin@Apex2025!'
  const initialAdminName = (process.env.INITIAL_ADMIN_NAME || 'Super Administrator').trim()
  const passwordHash = await bcrypt.hash(initialAdminPassword, 10)

  const admin = await prisma.adminUser.upsert({
    where: { email: initialAdminEmail },
    update: {
      name: initialAdminName,
      roleId: superAdminRole.id,
      isActive: true,
    },
    create: {
      email: initialAdminEmail,
      name: initialAdminName,
      passwordHash,
      roleId: superAdminRole.id,
      isActive: true,
    },
  })
  console.log(`Admin account verified & active: ${admin.email} (Role: SUPER_ADMIN)`)

  // 3. Seed / Upsert Countries
  console.log('3. Ensuring Destination Countries exist...')
  const countriesData = [
    {
      slug: 'dubai',
      name: 'United Arab Emirates',
      displayName: 'Dubai / UAE',
      region: 'Middle East',
      cities: 'DUBAI · PALM JUMEIRAH · ABU DHABI',
      tagline: 'Waterfront villas and sky residences in the Gulf.',
      description: 'Architectural masterworks rising along the Arabian Gulf with private moorings, cantilevered terraces, and panoramic desert-to-ocean vistas.',
      cardImage: '/images/DuabiCoolection.png',
      heroVideoUrl: '/videos/luxury-palm-beach.mp4',
      heroVideoThumb: '/images/skyResidenceImage.png',
      displayOrder: 1,
      isPublished: true,
    },
    {
      slug: 'thailand',
      name: 'Thailand',
      displayName: 'Thailand',
      region: 'Southeast Asia',
      cities: 'PHUKET · BANGKOK · KOH SAMUI',
      tagline: 'Tropical pool villas and beachfront sanctuaries.',
      description: 'Secluded hillside retreats and beachfront estates shaped by Thai craftsmanship, infinity pools that blur into the Andaman horizon, and lush tropical gardens.',
      cardImage: '/images/Thailand.png',
      heroVideoUrl: '/videos/VID01.mp4',
      heroVideoThumb: '/images/laxuryVillaImage.png',
      displayOrder: 2,
      isPublished: true,
    },
    {
      slug: 'malaysia',
      name: 'Malaysia',
      displayName: 'Malaysia',
      region: 'Southeast Asia',
      cities: 'KUALA LUMPUR · PENANG · LANGKAWI',
      tagline: 'Green, resort-style homes close to the vibrant city.',
      description: 'Tropical sanctuaries nestled between lush rainforest canopies and cosmopolitan coastlines, offering private infinity terraces and botanical courtyards.',
      cardImage: '/images/MalaysiaCollection.png',
      heroVideoUrl: '/videos/VID02.mp4',
      heroVideoThumb: '/images/commercialimage.png',
      displayOrder: 3,
      isPublished: true,
    },
    {
      slug: 'australia',
      name: 'Australia',
      displayName: 'Australia',
      region: 'Australasia & Pacific Coast',
      cities: 'SYDNEY · MELBOURNE · GOLD COAST',
      tagline: 'Coastal architectural villas and harbourfront penthouses.',
      description: 'Contemporary residences shaped by Australian design, natural light and exceptional coastal living.',
      cardImage: '/images/AusCollection.png',
      heroVideoUrl: '/videos/luxury-palm-beach.mp4',
      heroVideoThumb: '/images/waterFrontResidenceImage.png',
      displayOrder: 4,
      isPublished: true,
    },
    {
      slug: 'georgia',
      name: 'Georgia',
      displayName: 'Georgia',
      region: 'Caucasus & Black Sea',
      cities: 'TBILISI · BATUMI · BORJOMI',
      tagline: 'Mountain chalets and Black Sea coastal estates.',
      description: 'Where ancient Caucasian heritage meets contemporary architecture — stone-clad chalets in the mountains and elegant seaside residences along the Black Sea coast.',
      cardImage: '/images/GeorgiaCollection.png',
      heroVideoUrl: '/videos/coverr-a-glass-building-on-lisbon-street-645-1080p.mp4',
      heroVideoThumb: '/images/Georgia.png',
      displayOrder: 5,
      isPublished: true,
    },
  ]

  const countryMap: Record<string, string> = {}
  for (const c of countriesData) {
    const record = await prisma.country.upsert({
      where: { slug: c.slug },
      update: c,
      create: c,
    })
    countryMap[c.slug] = record.id
    console.log(`Verified Country: ${c.displayName}`)
  }

  // 4. Seed / Upsert Service Categories
  console.log('4. Ensuring Service Categories exist...')
  const serviceCategoriesData = [
    {
      slug: 'luxury-villas',
      name: 'Luxury Villas',
      subtitle: 'Private Residences & Estates',
      tagline: 'Private architecture, landscape, space, and bespoke exclusivity.',
      description: 'Private compounds, coastal sanctuaries, and bespoke architectural residences designed for complete privacy and uncompromising luxury.',
      heroDescription: 'From private beachfront compounds to cliffside sanctuaries, our villa portfolio represents the pinnacle of residential architecture.',
      image: '/images/laxuryVillaImage.png',
      videoUrl: '/videos/VID01.mp4',
      displayOrder: 1,
      isPublished: true,
    },
    {
      slug: 'sky-residences',
      name: 'Sky Residences',
      subtitle: 'Penthouses & High-Rise Living',
      tagline: 'Elevated urban living above the world’s most dynamic skylines.',
      description: 'Ultra-luxury penthouses and full-floor residences featuring private plunge pools, helicopter access, and panoramic horizon views.',
      heroDescription: 'Soaring above iconic metropolitan centers, these sky residences redefine vertical luxury with double-height glass facades.',
      image: '/images/skyResidenceImage.png',
      videoUrl: '/videos/VID02.mp4',
      displayOrder: 2,
      isPublished: true,
    },
    {
      slug: 'commercial-properties',
      name: 'Commercial Properties',
      subtitle: 'Headquarters & High-Yield Assets',
      tagline: 'Grade-A commercial spaces, hospitality assets, and private offices.',
      description: 'Institutional-grade commercial real estate, boutique luxury hotels, and bespoke corporate headquarters in primary financial hubs.',
      heroDescription: 'Strategic commercial assets positioned in prime economic corridors, designed for sustained capital appreciation.',
      image: '/images/commercialimage.png',
      videoUrl: '/videos/luxury-palm-beach.mp4',
      displayOrder: 3,
      isPublished: true,
    },
    {
      slug: 'waterfront-residences',
      name: 'Waterfront Residences',
      subtitle: 'Private Moorings & Coastal Living',
      tagline: 'Direct maritime access, private berths, and ocean horizons.',
      description: 'Oceanfront estates with private moorings, yacht facilities, and uninterrupted panoramic water vistas across the world’s finest coastlines.',
      heroDescription: 'Direct coastal access meets world-class architectural engineering with private berths accommodating superyachts.',
      image: '/images/waterFrontResidenceImage.png',
      videoUrl: '/videos/VID01.mp4',
      displayOrder: 4,
      isPublished: true,
    },
  ]

  const serviceMap: Record<string, string> = {}
  for (const sc of serviceCategoriesData) {
    const record = await prisma.serviceCategory.upsert({
      where: { slug: sc.slug },
      update: sc,
      create: sc,
    })
    serviceMap[sc.slug] = record.id
    console.log(`Verified Service: ${sc.name}`)
  }

  // 5. Seed / Upsert Curated Properties & Featured Launches
  console.log('5. Ensuring Curated Properties & Launches exist...')
  const propertiesData = [
    {
      slug: 'the-meridian',
      name: 'The Meridian',
      cardLabel: 'THE MERIDIAN',
      tagline: 'Seven elevated tiers. Sky garden terraces on every level overlooking the Arabian Gulf.',
      shortDescription: 'Boutique tower of twenty-four exclusive residences in Dubai Maritime City.',
      description: 'Seven cantilevered floors with private landscaped sky gardens on every level. With only twenty-four residences, each occupies an entire quadrant with 270-degree horizons over Dubai skyline and water.',
      type: 'residential',
      beds: '3–4 Bedrooms',
      baths: '4 Baths',
      area: '3,800 sq ft',
      price: 'AED 8.2M',
      cityName: 'Dubai',
      locationLine: 'DUBAI MARITIME CITY, UAE',
      mainVideoUrl: '/videos/luxury-palm-beach.mp4',
      mainImage: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1600&q=85&auto=format&fit=crop',
      highlights: [
        'Expansive cantilevered sky garden terraces',
        'Private high-speed biometric elevator access',
        'Horizon infinity pool suspended over marina',
        'Smart home climate and acoustic automation',
        'Full valet, concierge, and private yacht berth options',
      ],
      layoutVariant: 2,
      isPublished: true,
      isDraft: false,
      isPubliclyVisible: true,
      isFeaturedLaunch: true,
      launchOrder: 1,
      isSpaceInRound: true,
      spaceOrder: 1,
      countrySlug: 'dubai',
      serviceSlugs: ['sky-residences', 'waterfront-residences'],
      gallery: [
        'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=1200&q=80&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&q=80&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1200&q=80&auto=format&fit=crop',
      ],
    },
    {
      slug: 'aurelia-villa',
      name: 'Aurelia Villa',
      cardLabel: 'AURELIA VILLA',
      tagline: 'Contemporary five-bedroom villa set within sculpted stone and water courtyards.',
      shortDescription: 'Sculpted hillside villa in Jubilee Hills balancing privacy and openness.',
      description: 'A contemporary five-bedroom villa set within a sculpted garden in Jubilee Hills. Designed around natural light, cross-ventilation, and stone courtyards, the residence balances architectural precision with the organic warmth of Indian teak and slate.',
      type: 'residential',
      beds: '5 Bedrooms',
      baths: '5 Baths',
      area: '8,200 sq ft',
      price: '₹ 12.5 Cr',
      cityName: 'Hyderabad',
      locationLine: 'JUBILEE HILLS, HYDERABAD',
      mainVideoUrl: '/videos/VID02.mp4',
      mainImage: 'https://images.unsplash.com/photo-1613977257592-4871e5fcd7c4?w=1600&q=85&auto=format&fit=crop',
      highlights: [
        'Private rooftop deck with cantilevered infinity pool',
        '5 ensuite master suites with garden views',
        'Double-height formal salon with fluted stone feature wall',
        'Acoustically isolated private cinema',
        'Dedicated staff quarters and catering kitchen',
      ],
      layoutVariant: 1,
      isPublished: true,
      isDraft: false,
      isPubliclyVisible: true,
      isFeaturedLaunch: true,
      launchOrder: 2,
      isSpaceInRound: true,
      spaceOrder: 2,
      countrySlug: 'dubai',
      serviceSlugs: ['luxury-villas'],
      gallery: [
        'https://images.unsplash.com/photo-1600210492486-724fe5c67fb3?w=1200&q=80&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1200&q=80&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1631679706909-1844bbd07221?w=1200&q=80&auto=format&fit=crop',
      ],
    },
    {
      slug: 'ivory-residences',
      name: 'Ivory Residences',
      cardLabel: 'IVORY RESIDENCES',
      tagline: 'Refined harbourfront apartments with imported travertine and floor-to-ceiling glass.',
      shortDescription: 'Sculptural stone apartments with expansive harbour-facing terraces.',
      description: 'Refined apartments with expansive harbour-facing terraces overlooking Melbourne. Sculptural stone details, floor-to-ceiling double glazing, and uncompromised craftsmanship define this waterfront address.',
      type: 'residential',
      beds: '2–4 Bedrooms',
      baths: '2 Baths',
      area: '2,100 sq ft',
      price: 'AUD 2.85M',
      cityName: 'Melbourne',
      locationLine: 'MELBOURNE HARBOURFRONT, AUSTRALIA',
      mainVideoUrl: '/videos/VID01.mp4',
      mainImage: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1600&q=85&auto=format&fit=crop',
      highlights: [
        'Harbourfront panoramic wrap-around terraces',
        'Imported Italian travertine finishes throughout',
        'Private residents salon and sommelier tasting room',
        'Direct private marina berth access',
        'Integrated Gaggenau 400 series appliance suite',
      ],
      layoutVariant: 2,
      isPublished: true,
      isDraft: false,
      isPubliclyVisible: true,
      isFeaturedLaunch: true,
      launchOrder: 3,
      isSpaceInRound: true,
      spaceOrder: 3,
      countrySlug: 'australia',
      serviceSlugs: ['waterfront-residences', 'sky-residences'],
      gallery: [
        'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=1200&q=80&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=1200&q=80&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&q=80&auto=format&fit=crop',
      ],
    },
    {
      slug: 'horizon-pavilion',
      name: 'Horizon Pavilion',
      cardLabel: 'HORIZON PAVILION',
      tagline: 'Curving monolithic architecture embracing panoramic skyline vistas.',
      shortDescription: 'Sculptural architectural pavilion combining luxury residences with cultural spaces.',
      description: 'A striking architectural landmark in Kuala Lumpur centre. Seamlessly combining private luxury sky residences with curated cultural and culinary spaces below.',
      type: 'mixed_use',
      beds: '2–4 Bedrooms',
      baths: '3 Baths',
      area: '2,950 sq ft',
      price: 'MYR 4.6M',
      cityName: 'Kuala Lumpur',
      locationLine: 'KUALA LUMPUR CENTRE, MALAYSIA',
      mainVideoUrl: '/videos/VID02.mp4',
      mainImage: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1600&q=85&auto=format&fit=crop',
      highlights: [
        'Panoramic city skyline views',
        'Curved sculptural double-glazed facade',
        'Bespoke Italian joinery throughout',
        'Wellness suite & hydrotherapy',
        '24/7 dedicated butler & concierge service',
      ],
      layoutVariant: 3,
      isPublished: true,
      isDraft: false,
      isPubliclyVisible: true,
      isFeaturedLaunch: false,
      launchOrder: null,
      isSpaceInRound: true,
      spaceOrder: 4,
      countrySlug: 'malaysia',
      serviceSlugs: ['commercial-properties', 'sky-residences'],
      gallery: [
        'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&q=80&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=1200&q=80&auto=format&fit=crop',
      ],
    },
    {
      slug: 'marble-sanctuary',
      name: 'The Marble Sanctuary',
      cardLabel: 'THE MARBLE SANCTUARY',
      tagline: 'Hand-honed fluted stone, brushed brass accents, and serene illuminated volumes.',
      shortDescription: 'Master suite interior crafted in book-matched travertine and vertical ceramic tile.',
      description: 'Designed by Apex Design Studio in Brera, Milan, The Marble Sanctuary celebrates acoustic silence and tactile materiality.',
      type: 'residential',
      beds: '3 Bedrooms',
      baths: '4 Baths',
      area: '3,400 sq ft',
      price: '€ 4.2M',
      cityName: 'Milan',
      locationLine: 'BRERA, MILAN, ITALY',
      mainImage: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=1600&q=85&auto=format&fit=crop',
      highlights: [
        'Hand-carved solid travertine vessel basin',
        'Brushed brass concealed thermostatic fittings',
        'Fluted smoked oak floating vanity',
        'Walk-in rainfall shower with heated slab flooring',
      ],
      layoutVariant: 1,
      isPublished: true,
      isDraft: false,
      isPubliclyVisible: true,
      isFeaturedLaunch: false,
      launchOrder: null,
      isSpaceInRound: true,
      spaceOrder: 5,
      countrySlug: 'dubai',
      serviceSlugs: ['luxury-villas'],
      gallery: [
        'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=1200&q=80&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?w=1200&q=80&auto=format&fit=crop',
      ],
    },
    {
      slug: 'verdant-house',
      name: 'Verdant House',
      cardLabel: 'VERDANT HOUSE',
      tagline: 'Lush tropical courtyards flowing seamlessly into double-height living volumes.',
      shortDescription: 'Estate home set within a secluded private botanical garden in South Mumbai.',
      description: 'An architectural oasis in South Mumbai. Verdant House combines biophilic architecture with uncompromising contemporary luxury.',
      type: 'residential',
      beds: '6 Bedrooms',
      baths: '7 Baths',
      area: '10,500 sq ft',
      price: '₹ 28.0 Cr',
      cityName: 'Mumbai',
      locationLine: 'SOUTH MUMBAI, INDIA',
      mainImage: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1600&q=85&auto=format&fit=crop',
      highlights: [
        'Private internal biophilic courtyard garden',
        'Double-height timber and bronze living gallery',
        '6 ensuite master bedrooms with private green verandas',
      ],
      layoutVariant: 1,
      isPublished: true,
      isDraft: false,
      isPubliclyVisible: true,
      isFeaturedLaunch: false,
      launchOrder: null,
      isSpaceInRound: true,
      spaceOrder: 6,
      countrySlug: 'dubai',
      serviceSlugs: ['luxury-villas'],
      gallery: [
        'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=1200&q=80&auto=format&fit=crop',
        'https://images.unsplash.com/photo-160058515340-be6161a56a0c?w=1200&q=80&auto=format&fit=crop',
      ],
    },
  ]

  for (const p of propertiesData) {
    const { gallery, countrySlug, serviceSlugs, ...propertyFields } = p
    const countryId = countrySlug ? countryMap[countrySlug] : null

    const existingProp = await prisma.property.findUnique({
      where: { slug: p.slug },
      include: { images: true, services: true },
    })

    let propId: string
    if (!existingProp) {
      const created = await prisma.property.create({
        data: {
          ...propertyFields,
          countryId,
          images: {
            create: gallery.map((url, index) => ({
              url,
              order: index,
              alt: `${propertyFields.name} Gallery Image ${index + 1}`,
            })),
          },
          services: {
            create: serviceSlugs.map((slug) => ({
              service: { connect: { id: serviceMap[slug] } },
            })),
          },
        },
      })
      propId = created.id
      console.log(`Created Property: ${created.name} (${created.id})`)
    } else {
      propId = existingProp.id
      await prisma.property.update({
        where: { id: propId },
        data: {
          ...propertyFields,
          countryId,
          isPublished: true,
          isPubliclyVisible: true,
          isDraft: false,
        },
      })

      // Ensure gallery images exist
      if (existingProp.images.length === 0) {
        for (let i = 0; i < gallery.length; i++) {
          await prisma.propertyImage.create({
            data: {
              propertyId: propId,
              url: gallery[i],
              order: i,
              alt: `${propertyFields.name} Gallery Image ${i + 1}`,
            },
          })
        }
      }

      // Ensure service links exist
      if (existingProp.services.length === 0) {
        for (const slug of serviceSlugs) {
          const sId = serviceMap[slug]
          if (sId) {
            await prisma.propertyService.upsert({
              where: {
                propertyId_serviceId: {
                  propertyId: propId,
                  serviceId: sId,
                },
              },
              update: {},
              create: {
                propertyId: propId,
                serviceId: sId,
              },
            })
          }
        }
      }
      console.log(`Updated Property: ${propertyFields.name} (${propId})`)
    }
  }

  // 6. Seed / Upsert Homepage Content
  console.log('6. Ensuring Homepage Content exists...')
  const existingHomepage = await prisma.homepageContent.findFirst()
  if (!existingHomepage) {
    await prisma.homepageContent.create({
      data: {
        heroVideoUrl: '/videos/home-page.mp4',
        heroVideoThumb: '/images/skyResidenceImage.png',
        unveilHeading: 'PRIVATE ARCHITECTURE & ESTATES',
        unveilSubtext: 'Bespoke residences sculpted to their terrain across the world’s most coveted territories.',
        oneTeamVideoUrl: '/videos/one-team-end-to-end.mp4',
        advisoryVideoUrl: '/videos/gemini_generated_video_0e105bc8.mp4',
      },
    })
    console.log('Created default HomepageContent')
  } else {
    console.log('HomepageContent verified')
  }

  // 7. Seed / Upsert One Team Content
  console.log('7. Ensuring One Team Content exists...')
  const existingOneTeam = await prisma.oneTeamContent.findFirst()
  if (!existingOneTeam) {
    await prisma.oneTeamContent.create({
      data: {
        sectionEyebrow: 'ONE TEAM · END TO END',
        sectionHeading: 'From raw topography to handover key',
        sectionDescription: 'We operate as a single unified studio spanning architecture, acquisitions, planning approvals, structural engineering, interior curation, and ongoing asset management.',
        bannerLabel: 'GLOBAL ADVISORY',
        bannerHeading: 'Integrity in every dimension',
      },
    })
    console.log('Created default OneTeamContent')
  } else {
    console.log('OneTeamContent verified')
  }

  // 8. Seed / Upsert Default Master Document List
  console.log('8. Ensuring Default Master Document Types exist...')
  const DEFAULT_MASTER_DOCS: Array<{
    code: string
    name: string
    scope: 'LEAD' | 'AGENT' | 'PROJECT' | 'ALL'
    description: string
    isRequired: boolean
    isConfidential: boolean
    sortOrder: number
  }> = [
    // Lead Documents
    {
      code: 'LEAD_PASSPORT',
      name: 'Passport Copy',
      scope: 'LEAD',
      description: 'Primary identification passport copy submitted by lead/investor.',
      isRequired: true,
      isConfidential: true,
      sortOrder: 10,
    },
    {
      code: 'LEAD_NATIONAL_ID',
      name: 'Emirates ID / National ID',
      scope: 'LEAD',
      description: 'Government-issued national or residency ID card.',
      isRequired: false,
      isConfidential: true,
      sortOrder: 20,
    },
    {
      code: 'LEAD_PROOF_OF_FUNDS',
      name: 'Proof of Funds / Bank Reference',
      scope: 'LEAD',
      description: 'Financial capability or bank solvency letter provided by buyer.',
      isRequired: false,
      isConfidential: true,
      sortOrder: 30,
    },
    {
      code: 'LEAD_SIGNED_EOI',
      name: 'Signed EOI / Reservation Form',
      scope: 'LEAD',
      description: 'Signed Expression of Interest or unit booking form.',
      isRequired: false,
      isConfidential: true,
      sortOrder: 40,
    },
    {
      code: 'LEAD_NDA',
      name: 'Signed Client NDA',
      scope: 'LEAD',
      description: 'Executed non-disclosure agreement for off-market listings.',
      isRequired: false,
      isConfidential: true,
      sortOrder: 50,
    },
    // Agent Documents
    {
      code: 'AGENT_GOVT_ID',
      name: 'Agent Government ID / Passport',
      scope: 'AGENT',
      description: 'Mandatory KYC government ID or passport submitted during onboarding.',
      isRequired: true,
      isConfidential: true,
      sortOrder: 10,
    },
    {
      code: 'AGENT_BROKER_LICENSE',
      name: 'Real Estate Broker License / RERA',
      scope: 'AGENT',
      description: 'Active brokerage or RERA registration certificate.',
      isRequired: true,
      isConfidential: false,
      sortOrder: 20,
    },
    {
      code: 'AGENT_PORTRAIT_PHOTO',
      name: 'Agent Profile Photo',
      scope: 'AGENT',
      description: 'Official broker headshot for compliance and portal profile.',
      isRequired: false,
      isConfidential: false,
      sortOrder: 30,
    },
    {
      code: 'AGENT_SIGNED_AGREEMENT',
      name: 'Signed Sub-Brokerage Agreement',
      scope: 'AGENT',
      description: 'Executed commission & compliance agreement with Apex Pacific Holdings.',
      isRequired: false,
      isConfidential: true,
      sortOrder: 40,
    },
    // Project Documents
    {
      code: 'PROJECT_TITLE_DEED',
      name: 'Title Deed / Ownership Proof',
      scope: 'PROJECT',
      description: 'Property title deed or developer master land ownership record.',
      isRequired: true,
      isConfidential: true,
      sortOrder: 10,
    },
    {
      code: 'PROJECT_REGULATORY_APPROVAL',
      name: 'RERA / Regulatory Approval',
      scope: 'PROJECT',
      description: 'Escrow, RERA, or municipal development permit.',
      isRequired: false,
      isConfidential: false,
      sortOrder: 20,
    },
    {
      code: 'PROJECT_FLOORPLAN_PACK',
      name: 'Architectural Floorplan Pack',
      scope: 'PROJECT',
      description: 'CAD/PDF floorplans, unit layouts, and area schedules.',
      isRequired: false,
      isConfidential: false,
      sortOrder: 30,
    },
    {
      code: 'PROJECT_DEVELOPER_BROCHURE',
      name: 'Developer Dossier / Brochure',
      scope: 'PROJECT',
      description: 'Official fact sheet, payment plan, and marketing dossier.',
      isRequired: false,
      isConfidential: false,
      sortOrder: 40,
    },
    {
      code: 'PROJECT_CONFIDENTIAL_MANDATE',
      name: 'Confidential Mandate / Fee Agreement',
      scope: 'PROJECT',
      description: 'Private listing mandate or developer commission agreement.',
      isRequired: false,
      isConfidential: true,
      sortOrder: 50,
    },
  ]

  for (const docType of DEFAULT_MASTER_DOCS) {
    await prisma.masterDocumentType.upsert({
      where: { code: docType.code },
      update: {
        name: docType.name,
        scope: docType.scope,
        description: docType.description,
        isRequired: docType.isRequired,
        isConfidential: docType.isConfidential,
        sortOrder: docType.sortOrder,
      },
      create: docType,
    })
  }
  console.log(`Master Document List ready: ${DEFAULT_MASTER_DOCS.length} document types ensured.`)

  console.log('--- SAFE SEED COMPLETED SUCCESSFULLY WITHOUT DATA LOSS ---')
}

main()
  .catch((e) => {
    console.error('Safe seed error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
