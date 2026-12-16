import type { Metadata } from "next"
import { getSiteData } from "@/lib/site-data"
import { SITE_NAME, SITE_URL, absoluteUrl, personSchema } from "@/lib/seo"

export async function generateMetadata(): Promise<Metadata> {
  const { profile } = await getSiteData()
  return {
    title: `Résumé: ${profile.role}`,
    description:
      `Résumé for ${profile.name}: ${profile.role} with hands-on experience in Django, FastAPI, PostgreSQL, Redis, Docker, web scraping and automation. Based in ${profile.location}.`,
    keywords: [
      "Shahroz Khan resume",
      `${profile.role} CV`,
      "backend developer resume Lahore",
      "Django FastAPI developer CV",
    ],
    alternates: { canonical: "/resume" },
    openGraph: {
      type: "profile",
      url: absoluteUrl("/resume"),
      title: `Résumé: ${profile.role} | ${SITE_NAME}`,
      description:
        `${profile.role} with hands-on experience in Django, FastAPI, PostgreSQL, Redis, Docker and automation.`,
      siteName: `${SITE_NAME} Portfolio`,
      images: [{ url: "/og-portfolio.png", width: 1200, height: 630, alt: `${SITE_NAME} résumé` }],
    },
    twitter: {
      card: "summary_large_image",
      title: `Résumé: ${profile.role} | ${SITE_NAME}`,
      description: `Résumé for ${profile.name}, ${profile.role}.`,
      images: ["/og-portfolio.png"],
    },
    robots: { index: true, follow: true },
  }
}

export default async function ResumeLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await getSiteData()
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      personSchema(profile),
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/resume#webpage`,
        url: absoluteUrl("/resume"),
        name: `Résumé | ${SITE_NAME}`,
        description:
          `Résumé for ${profile.name}, ${profile.role} specialising in APIs, automation and data pipelines.`,
        inLanguage: "en",
        about: { "@id": `${SITE_URL}/#person` },
        isPartOf: { "@id": `${SITE_URL}/#website` },
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      {children}
    </>
  )
}
