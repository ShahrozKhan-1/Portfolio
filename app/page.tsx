import { PortfolioHome } from "@/components/site/portfolio-home"
import { getSiteData } from "@/lib/site-data"
import { profilePageSchema } from "@/lib/seo"

export default async function Home() {
  const data = await getSiteData()
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [profilePageSchema(data.profile)],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <PortfolioHome data={data} />
    </>
  )
}
