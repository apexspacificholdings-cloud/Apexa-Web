interface GoogleAnalyticsProps {
  gaId?: string
}

export function GoogleAnalytics({ gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || 'G-76HLP19BD4' }: GoogleAnalyticsProps) {
  if (!gaId) return null

  return (
    <>
      <script
        async
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
      />
      <script
        id="ga-init"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${gaId}', {
              send_page_view: true
            });
          `,
        }}
      />
    </>
  )
}
