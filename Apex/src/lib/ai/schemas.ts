import { z } from 'zod'

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

// ---------- analyze-image ----------
export const analyzeReq = z.object({
  imageUrl: z.string().min(1, 'imageUrl is required'),
  context: z
    .object({
      name: z.string().max(150).optional().nullable(),
      cityName: z.string().max(100).optional().nullable(),
      countryName: z.string().max(100).optional().nullable(),
      type: z.string().max(100).optional().nullable(),
    })
    .optional(),
})

export const analyzeModel = z.object({
  alt: z
    .string()
    .describe(
      "Refined architectural space title, 2-5 words, e.g. 'Master Living Salon' or 'Private Courtyard & Pool'"
    ),
  description: z
    .string()
    .describe(
      '2-3 refined sentences (max 60 words) describing visible materials, finishes, lighting, and craftsmanship. Only describe what is visible.'
    ),
})

export const analyzeFinal = z.object({
  alt: z.string().min(2).max(80).transform(clean),
  description: z.string().min(20).max(600).transform(clean),
})

export type AnalyzeImageResult = z.infer<typeof analyzeFinal>

// ---------- generate-copy ----------
export const COPY_ENTITIES = ['property', 'country', 'service'] as const
export type CopyEntity = (typeof COPY_ENTITIES)[number]

export const COPY_REQUEST_FIELDS = [
  'type',
  'tagline',
  'shortDescription',
  'description',
  'heroDescription',
  'highlights',
  'metaTitle',
  'metaDescription',
  'meta',
] as const
export type CopyRequestField = (typeof COPY_REQUEST_FIELDS)[number]

const FIELD_DEFS = {
  type: [
    z
      .string()
      .describe(
        "Accurate property category based on the development, e.g. 'Residential Apartments', 'Luxury Villa', 'Sky Residence', 'Waterfront Estate', 'Townhouse', 'Commercial Property'"
      ),
    z.string().min(2).max(80).transform(clean),
  ],
  tagline: [
    z.string().describe('Understated ultra-luxury tagline, max 90 characters'),
    z.string().min(5).max(140).transform(clean),
  ],
  shortDescription: [
    z.string().describe('1-2 sentence executive summary, max 220 characters'),
    z.string().min(20).max(300).transform(clean),
  ],
  description: [
    z
      .string()
      .describe(
        '3 refined architectural paragraphs separated by blank lines (no bullet lists)'
      ),
    z
      .string()
      .min(120)
      .max(3500)
      .transform((s) => s.trim()),
  ],
  heroDescription: [
    z
      .string()
      .describe('Editorial hero paragraph for a service page, max 400 characters'),
    z.string().min(40).max(600).transform(clean),
  ],
  highlights: [
    z
      .array(z.string())
      .describe(
        'Exactly 6 distinct architectural or lifestyle highlights, each 4-10 words (max 90 chars)'
      ),
    z.array(z.string().min(3).max(120).transform(clean)).length(6),
  ],
  metaTitle: [
    z
      .string()
      .describe('SEO Meta Title, STRICTLY max 60 characters, primary keyword first'),
    z.string().min(10).max(60).transform(clean),
  ],
  metaDescription: [
    z
      .string()
      .describe(
        'SEO Meta Description, 120-155 characters, concrete luxury value proposition, no trailing ellipsis'
      ),
    z.string().min(60).max(155).transform(clean),
  ],
} as const

export type CopyKey = keyof typeof FIELD_DEFS

export const expandCopyFields = (fields: CopyRequestField[]): CopyKey[] =>
  Array.from(
    new Set(
      fields.flatMap((f): CopyKey[] =>
        f === 'meta' ? ['metaTitle', 'metaDescription'] : [f]
      )
    )
  )

export const copyModelSchema = (keys: CopyKey[]) =>
  z.object(
    Object.fromEntries(keys.map((k) => [k, FIELD_DEFS[k][0]])) as Record<
      string,
      z.ZodTypeAny
    >
  )

export const copyFinalSchema = (keys: CopyKey[]) =>
  z.object(
    Object.fromEntries(keys.map((k) => [k, FIELD_DEFS[k][1]])) as Record<
      string,
      z.ZodTypeAny
    >
  )

export const copyReq = z.object({
  entity: z.enum(COPY_ENTITIES),
  fields: z.array(z.enum(COPY_REQUEST_FIELDS)).min(1),
  useWebSearch: z.boolean().optional(),
  context: z.object({
    name: z.string().trim().min(1, 'Name is required').max(180),
    type: z.string().max(100).optional().nullable(),
    cityName: z.string().max(100).optional().nullable(),
    countryName: z.string().max(100).optional().nullable(),
    locationLine: z.string().max(180).optional().nullable(),
    region: z.string().max(100).optional().nullable(),
    cities: z.string().max(250).optional().nullable(),
    subtitle: z.string().max(180).optional().nullable(),
    beds: z.string().max(60).optional().nullable(),
    baths: z.string().max(60).optional().nullable(),
    area: z.string().max(60).optional().nullable(),
    tagline: z.string().max(200).optional().nullable(),
    description: z.string().max(4000).optional().nullable(),
    highlights: z.array(z.string().max(150)).max(12).optional(),
    architecturalFocus: z.array(z.string().max(150)).max(20).optional(),
  }),
})

// ---------- crm-draft ----------
export const CRM_DRAFT_MODES = ['lead_followup', 'admin_message', 'admin_reply'] as const
export type CrmDraftMode = (typeof CRM_DRAFT_MODES)[number]

export const CRM_CHANNELS = ['EMAIL', 'WHATSAPP', 'CALL_SCRIPT', 'INTERNAL'] as const
export type CrmChannel = (typeof CRM_CHANNELS)[number]

export const crmDraftReq = z.object({
  mode: z.enum(CRM_DRAFT_MODES),
  leadId: z.string().trim().min(1).max(100).optional(),
  channel: z.enum(CRM_CHANNELS).optional().default('EMAIL'),
  agentNote: z
    .string()
    .trim()
    .min(2, 'Enter a short conversation note or instruction.')
    .max(1500),
  includeKbSearch: z.boolean().optional(),
  previousThread: z.string().max(4000).optional(),
})

export const crmDraftModel = z.object({
  subject: z
    .string()
    .describe('Concise email subject line or message header, max 90 characters'),
  message: z
    .string()
    .describe(
      'Ready-to-send polite, clear message body tailored to the conversation history and instruction'
    ),
  suggestedNextStep: z
    .string()
    .describe(
      '1 concise internal next-step reminder for the advisor (e.g. "Follow up Tuesday at 4 PM"), max 140 characters'
    ),
})

export const crmDraftFinal = z.object({
  subject: z.string().min(3).max(120).transform(clean),
  message: z
    .string()
    .min(20)
    .max(3000)
    .transform((s) => s.trim()),
  suggestedNextStep: z.string().min(5).max(200).transform(clean),
})

export type CrmDraftResult = z.infer<typeof crmDraftFinal>

// ---------- generate-insight ----------
export const generateInsightReq = z.object({
  topic: z
    .string()
    .trim()
    .min(3, 'Enter an article topic or headline idea.')
    .max(300),
  category: z.string().trim().min(2).max(100),
  audience: z.string().trim().max(200).optional(),
  keyPoints: z.string().trim().max(1000).optional(),
  useWebSearch: z.boolean().optional().default(true),
})

export const insightFaqSchema = z.object({
  question: z.string().trim().min(5).max(240),
  answer: z.string().trim().min(10).max(1000),
})

export const generateInsightModel = z.object({
  title: z
    .string()
    .describe('Authoritative institutional article headline, max 120 characters'),
  slug: z
    .string()
    .describe('Lowercase kebab-case URL slug derived from the title'),
  excerpt: z
    .string()
    .describe('Concise 2-sentence meta abstract between 130 and 165 characters'),
  content: z
    .string()
    .describe(
      'Full institutional Markdown article with ## section headers, - bullet lists, and **bold** highlights (900-1800 words)'
    ),
  readTime: z
    .string()
    .describe('Estimated reading time formatted strictly as "X min read" (e.g. "6 min read")'),
  faqs: z
    .array(insightFaqSchema)
    .min(3)
    .max(6)
    .describe('3 to 6 high-value investor FAQs for Google FAQPage structured data'),
})

function normalizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .slice(0, 140)
}

function normalizeReadTime(raw: string, content: string): string {
  const match = raw.match(/(\d+)\s*min/i)
  if (match) {
    const mins = Math.max(1, Math.min(45, Number(match[1])))
    return `${mins} min read`
  }
  const words = content.trim().split(/\s+/).filter(Boolean).length
  return `${Math.max(1, Math.ceil(words / 200))} min read`
}

export const generateInsightFinal = z
  .object({
    title: z.string().min(8).max(180).transform(clean),
    slug: z.string().min(3).max(160).transform(normalizeSlug),
    excerpt: z.string().min(40).max(320).transform(clean),
    content: z.string().min(300).max(24000).transform((s) => s.trim()),
    readTime: z.string().min(3).max(30).transform(clean),
    faqs: z.array(insightFaqSchema).min(3).max(6),
  })
  .transform((val) => ({
    ...val,
    slug: val.slug || normalizeSlug(val.title),
    readTime: normalizeReadTime(val.readTime, val.content),
  }))

export type GenerateInsightResult = z.infer<typeof generateInsightFinal>


