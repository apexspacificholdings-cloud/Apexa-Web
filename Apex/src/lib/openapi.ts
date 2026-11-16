export interface OpenApiConfig {
  baseUrl?: string
  includeAdminEndpoints?: boolean
}

export function generateOpenApiSpec(config: OpenApiConfig = {}) {
  const baseUrl = config.baseUrl || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  const includeAdmin = config.includeAdminEndpoints !== false

  const spec: Record<string, any> = {
    openapi: '3.1.0',
    info: {
      title: 'Apex Pacific Holdings API Reference',
      version: '1.0.0',
      description:
        'Official interactive API documentation for Apex Pacific Holdings luxury real estate platform. Provides endpoints for public discovery, content management (CMS), property portfolio, transactions, and infrastructure health.',
      contact: {
        name: 'Apex Pacific Holdings Engineering',
        email: 'admin@apexpacificholdings.com',
        url: baseUrl,
      },
    },
    servers: [
      {
        url: baseUrl,
        description: process.env.NODE_ENV === 'production' ? 'Production Server' : 'Local Development Server',
      },
    ],
    tags: [
      { name: 'Public Discovery', description: 'Client-facing catalog, destination showcases, and landing page' },
      { name: 'Enquiries & Contact', description: 'Customer inquiry submission and client communications' },
      { name: 'Infrastructure & Health', description: 'System health probe, PostgreSQL database & Cloudflare R2 reachability' },
      ...(includeAdmin
        ? [
            { name: 'Authentication', description: 'Admin authentication, JWT sessions, and credential management' },
            { name: 'Analytics & Dashboard', description: 'Executive metrics, financial valuations, and traffic analytics' },
            { name: 'Portfolio Management', description: 'CRUD, pricing, and lifecycle publishing for architectural projects' },
            { name: 'Deals & Transactions', description: 'Transaction completion, sales recording, and financial adjustments' },
            { name: 'Website CMS', description: 'Dynamic CMS fields, homepage video reels, and showcase cards' },
            { name: 'Media Storage (Cloudflare R2)', description: 'Cloudflare R2 storage sync, direct presigned uploads, and asset catalog' },
            { name: 'Operations & Team', description: 'Role-based access control (RBAC), team accounts, and system settings' },
          ]
        : []),
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Provide your JWT administrator session token in the Authorization header: `Bearer <token>`',
        },
        CookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'apex_admin_session',
          description: 'Automatic session cookie set by `/api/admin/auth/login`.',
        },
      },
      schemas: {
        HealthResponse: {
          type: 'object',
          properties: {
            status: { type: 'string', example: 'healthy' },
            timestamp: { type: 'string', format: 'date-time' },
            uptimeSeconds: { type: 'integer', example: 124 },
            checks: {
              type: 'object',
              properties: {
                database: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'CONNECTED' },
                    databaseName: { type: 'string', example: 'apex' },
                    latencyMs: { type: 'integer', example: 12 },
                  },
                },
                r2Storage: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'CONNECTED' },
                    bucket: { type: 'string', example: 'apex-media' },
                    latencyMs: { type: 'integer', example: 45 },
                  },
                },
              },
            },
          },
        },
        PublicEnquiryInput: {
          type: 'object',
          required: ['name', 'email', 'phone', 'message'],
          properties: {
            name: { type: 'string', example: 'Alexander Wright' },
            email: { type: 'string', format: 'email', example: 'alexander@example.com' },
            phone: { type: 'string', example: '+971501234567' },
            service: {
              type: 'string',
              enum: ['Luxury Villas', 'Commercial Properties', 'Sky Residences', 'Waterfront Residences', 'General Enquiry'],
              example: 'Luxury Villas',
            },
            message: { type: 'string', example: 'Requesting an exclusive private viewing for The Meridian Penthouse.' },
            propertyId: { type: 'string', nullable: true, example: 'prop_clx123' },
            consent: { type: 'boolean', example: true },
          },
        },
        AdminLoginInput: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email', example: 'admin@apexpacificholdings.com' },
            password: { type: 'string', format: 'password', example: 'Admin@Apex2025!' },
          },
        },
        ProjectInput: {
          type: 'object',
          required: ['name', 'countryId', 'askingPriceNumeric', 'askingCurrency'],
          properties: {
            name: { type: 'string', example: 'The Luminary Sky Villa' },
            slug: { type: 'string', example: 'the-luminary-sky-villa' },
            countryId: { type: 'string', example: 'c_dubai' },
            cityName: { type: 'string', example: 'Palm Jumeirah' },
            askingPriceNumeric: { type: 'number', example: 12500000 },
            askingCurrency: { type: 'string', enum: ['AED', 'USD', 'EUR', 'GBP', 'THB', 'MYR', 'GEL', 'AUD'], example: 'AED' },
            isPOA: { type: 'boolean', example: false },
            bedroomsCount: { type: 'integer', example: 5 },
            bathroomsCount: { type: 'integer', example: 6 },
            areaNumeric: { type: 'number', example: 7800 },
            areaUnit: { type: 'string', enum: ['SQFT', 'SQM'], example: 'SQFT' },
            description: { type: 'string', example: 'Ultra-luxury waterfront residence featuring panoramic floor-to-ceiling glass.' },
            isPublished: { type: 'boolean', example: false },
          },
        },
        PresignMediaInput: {
          type: 'object',
          required: ['filename', 'contentType', 'size'],
          properties: {
            filename: { type: 'string', example: 'terrace-sunset.jpg' },
            contentType: { type: 'string', example: 'image/jpeg' },
            size: { type: 'integer', example: 2450000 },
            category: { type: 'string', enum: ['properties', 'countries', 'services', 'homepage', 'one-team', 'general'], example: 'properties' },
          },
        },
      },
    },
    paths: {
      '/api/health': {
        get: {
          tags: ['Infrastructure & Health'],
          summary: 'Infrastructure Health Probe',
          description: 'Live readiness and liveness check verifying PostgreSQL database latency and Cloudflare R2 cloud storage reachability.',
          responses: {
            '200': {
              description: 'All systems healthy',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/HealthResponse' } } },
            },
            '503': { description: 'One or more infrastructure services unavailable' },
          },
        },
      },
      '/api/public/homepage': {
        get: {
          tags: ['Public Discovery'],
          summary: 'Get Homepage Payload',
          description: 'Returns the complete curated public landing page data including hero video, destinations, featured launches, spaces in the round, and One Team cards.',
          responses: {
            '200': { description: 'Homepage showcase data' },
          },
        },
      },
      '/api/public/properties': {
        get: {
          tags: ['Public Discovery'],
          summary: 'List Public Properties Catalog',
          description: 'Returns published architectural properties with filtering by country, service category, price range, and pagination.',
          parameters: [
            { name: 'country', in: 'query', schema: { type: 'string' }, description: 'Country slug filter' },
            { name: 'service', in: 'query', schema: { type: 'string' }, description: 'Service category slug filter' },
            { name: 'minPrice', in: 'query', schema: { type: 'number' }, description: 'Minimum asking price' },
            { name: 'maxPrice', in: 'query', schema: { type: 'number' }, description: 'Maximum asking price' },
            { name: 'currency', in: 'query', schema: { type: 'string' }, description: 'Target display currency (e.g. AED, USD)' },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 }, description: 'Number of items per page' },
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 }, description: 'Page number' },
          ],
          responses: {
            '200': { description: 'Paginated list of luxury properties' },
          },
        },
      },
      '/api/public/properties/{country}/{slug}': {
        get: {
          tags: ['Public Discovery'],
          summary: 'Get Single Property Details',
          description: 'Retrieves complete specifications, architectural blueprints, gallery images, and location for a single property.',
          parameters: [
            { name: 'country', in: 'path', required: true, schema: { type: 'string' }, description: 'Country slug' },
            { name: 'slug', in: 'path', required: true, schema: { type: 'string' }, description: 'Property unique slug' },
          ],
          responses: {
            '200': { description: 'Property details' },
            '404': { description: 'Property not found' },
          },
        },
      },
      '/api/public/collection-countries': {
        get: {
          tags: ['Public Discovery'],
          summary: 'Get Destination Countries Portfolio',
          description: 'Returns country destinations enriched with property counts, cover imagery, and cinematic reels.',
          responses: {
            '200': { description: 'List of destination country collections' },
          },
        },
      },
      '/api/public/services': {
        get: {
          tags: ['Public Discovery'],
          summary: 'List Service Categories',
          description: 'Returns published service sectors (Luxury Villas, Sky Residences, Commercial, Waterfront).',
          responses: {
            '200': { description: 'List of service categories' },
          },
        },
      },
      '/api/public/space-in-round': {
        get: {
          tags: ['Public Discovery'],
          summary: 'Get Spaces in the Round',
          description: 'Returns circular 3D panoramic cards for interactive homepage 3D carousel.',
          responses: {
            '200': { description: 'List of 3D space cards' },
          },
        },
      },
      '/api/enquiries': {
        post: {
          tags: ['Enquiries & Contact'],
          summary: 'Submit Client Inquiry',
          description: 'Public endpoint to register interest in a property or general architectural advisory. Features IP rate-limiting, E.164 phone verification, and email validation.',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/PublicEnquiryInput' } } },
          },
          responses: {
            '200': { description: 'Inquiry successfully registered' },
            '400': { description: 'Validation error (invalid email, phone, or name)' },
            '429': { description: 'Rate limit exceeded' },
          },
        },
      },
      '/api/analytics/track': {
        post: {
          tags: ['Public Discovery'],
          summary: 'Track Page View & User Engagement',
          description: 'Records anonymized visit analytics, country origin, and device telemetry.',
          responses: {
            '200': { description: 'Event tracked successfully' },
          },
        },
      },
    },
  }

  // Include protected Admin endpoints if authorized or in development
  if (includeAdmin) {
    Object.assign(spec.paths, {
      '/api/admin/auth/login': {
        post: {
          tags: ['Authentication'],
          summary: 'Admin Login',
          description: 'Authenticates administrator credentials with bcrypt and returns an HTTP-only secure JWT session cookie.',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/AdminLoginInput' } } },
          },
          responses: {
            '200': { description: 'Successfully authenticated, session cookie set' },
            '401': { description: 'Invalid email or password' },
          },
        },
      },
      '/api/admin/auth/logout': {
        post: {
          tags: ['Authentication'],
          summary: 'Admin Logout',
          description: 'Revokes the active session token and clears the authentication cookie.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          responses: {
            '200': { description: 'Logged out successfully' },
          },
        },
      },
      '/api/admin/auth/me': {
        get: {
          tags: ['Authentication'],
          summary: 'Get Current Admin Profile',
          description: 'Retrieves current active administrator session identity, role, and permission grants.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          responses: {
            '200': { description: 'Current admin profile' },
            '401': { description: 'Unauthorized' },
          },
        },
      },
      '/api/admin/analytics/dashboard': {
        get: {
          tags: ['Analytics & Dashboard'],
          summary: 'Get Executive Dashboard Metrics',
          description: 'Aggregates total visits, published portfolio valuation by currency, completed deal volumes, pipeline stages, and recent enquiries.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          parameters: [
            { name: 'range', in: 'query', schema: { type: 'string', enum: ['today', '7d', '30d', '90d', 'ytd', 'custom'], default: '30d' } },
            { name: 'startDate', in: 'query', schema: { type: 'string', format: 'date' } },
            { name: 'endDate', in: 'query', schema: { type: 'string', format: 'date' } },
          ],
          responses: {
            '200': { description: 'Executive dashboard analytics' },
            '401': { description: 'Unauthorized' },
            '403': { description: 'Forbidden: Insufficient permissions' },
          },
        },
      },
      '/api/admin/projects': {
        get: {
          tags: ['Portfolio Management'],
          summary: 'List Admin Projects',
          description: 'Lists all projects with administrative metadata, status filtering (published, draft, archived, sold), and deal summaries.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          parameters: [
            { name: 'status', in: 'query', schema: { type: 'string', enum: ['all', 'published', 'draft', 'archived', 'sold'], default: 'all' } },
            { name: 'country', in: 'query', schema: { type: 'string' } },
            { name: 'currency', in: 'query', schema: { type: 'string' } },
          ],
          responses: {
            '200': { description: 'List of projects' },
            '401': { description: 'Unauthorized' },
          },
        },
        post: {
          tags: ['Portfolio Management'],
          summary: 'Create Project (Draft)',
          description: 'Creates a new architectural project in DRAFT state with validated pricing state.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ProjectInput' } } },
          },
          responses: {
            '201': { description: 'Project created successfully' },
            '400': { description: 'Validation error' },
            '401': { description: 'Unauthorized' },
            '403': { description: 'Forbidden' },
          },
        },
      },
      '/api/admin/projects/{id}/publish': {
        post: {
          tags: ['Portfolio Management'],
          summary: 'Publish Project',
          description: 'Publishes a draft project to the live public catalog and triggers cache revalidation.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: {
            '200': { description: 'Project published' },
            '401': { description: 'Unauthorized' },
          },
        },
      },
      '/api/admin/projects/{id}/unpublish': {
        post: {
          tags: ['Portfolio Management'],
          summary: 'Unpublish Project',
          description: 'Reverts a published project back to DRAFT state.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: {
            '200': { description: 'Project reverted to draft' },
          },
        },
      },
      '/api/admin/projects/{id}/archive': {
        post: {
          tags: ['Portfolio Management'],
          summary: 'Archive Project',
          description: 'Moves project to archive without deleting data.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: {
            content: { 'application/json': { schema: { type: 'object', properties: { reason: { type: 'string' } } } } },
          },
          responses: {
            '200': { description: 'Project archived' },
          },
        },
      },
      '/api/admin/deals': {
        get: {
          tags: ['Deals & Transactions'],
          summary: 'List Transaction Deals',
          description: 'Lists all pending and completed acquisition transactions with sales volume.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          responses: {
            '200': { description: 'List of transaction deals' },
          },
        },
      },
      '/api/admin/deals/{id}/complete': {
        post: {
          tags: ['Deals & Transactions'],
          summary: 'Complete Deal Transaction',
          description: 'Marks a deal transaction as completed, updates property acquisition state, and records audit entry.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['actualSalePrice', 'saleCurrency', 'buyerClientRef'],
                  properties: {
                    actualSalePrice: { type: 'number', example: 12000000 },
                    saleCurrency: { type: 'string', example: 'AED' },
                    buyerClientRef: { type: 'string', example: 'CL-8821' },
                    keepPubliclyVisible: { type: 'boolean', example: true },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Deal completed successfully' },
          },
        },
      },
      '/api/admin/media': {
        get: {
          tags: ['Media Storage (Cloudflare R2)'],
          summary: 'List Cloudflare R2 Media Assets',
          description: 'Returns synced media asset metadata with category filtering (properties, countries, services, homepage, one-team).',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          parameters: [
            { name: 'category', in: 'query', schema: { type: 'string' }, description: 'Asset category filter' },
            { name: 'type', in: 'query', schema: { type: 'string', enum: ['image', 'video'] }, description: 'Media type filter' },
          ],
          responses: {
            '200': { description: 'List of media assets' },
          },
        },
      },
      '/api/admin/media/presign': {
        post: {
          tags: ['Media Storage (Cloudflare R2)'],
          summary: 'Generate Direct Upload Presigned URL',
          description: 'Generates an authenticated S3/R2 presigned URL for direct, secure browser-to-Cloudflare uploads up to 500MB.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/PresignMediaInput' } } },
          },
          responses: {
            '200': {
              description: 'Presigned upload URL generated',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      uploadUrl: { type: 'string', example: 'https://1c43...r2.cloudflarestorage.com/apex-media/...' },
                      publicUrl: { type: 'string', example: 'https://pub-8de2...r2.dev/...' },
                      key: { type: 'string', example: 'properties/dubai/sky-villa-1.jpg' },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/api/admin/homepage': {
        get: {
          tags: ['Website CMS'],
          summary: 'Get Homepage CMS Settings',
          description: 'Retrieves all dynamic homepage text headers, subheadings, and video URLs.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          responses: {
            '200': { description: 'Homepage CMS fields' },
          },
        },
        put: {
          tags: ['Website CMS'],
          summary: 'Update Homepage CMS Settings',
          description: 'Updates dynamic homepage headlines, typography copy, and hero video reels.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          responses: {
            '200': { description: 'Homepage CMS updated' },
          },
        },
      },
      '/api/admin/enquiries': {
        get: {
          tags: ['Enquiries & Contact'],
          summary: 'List Customer Inquiries',
          description: 'Retrieves customer inquiries with status, date, and assigned advisor filtering.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          parameters: [
            { name: 'status', in: 'query', schema: { type: 'string' } },
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } },
          ],
          responses: {
            '200': { description: 'List of inquiries' },
          },
        },
      },
      '/api/admin/users': {
        get: {
          tags: ['Operations & Team'],
          summary: 'List Staff Team Accounts',
          description: 'Lists staff administrators, assigned roles, and activity status.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          responses: {
            '200': { description: 'List of admin users' },
          },
        },
      },
      '/api/admin/roles': {
        get: {
          tags: ['Operations & Team'],
          summary: 'List RBAC Roles & Permissions',
          description: 'Retrieves the complete Role-Based Access Control matrix.',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          responses: {
            '200': { description: 'Roles and permissions matrix' },
          },
        },
      },
    })
  }

  return spec
}
