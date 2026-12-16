import type { MetadataRoute } from "next"
import { getSiteData } from "@/lib/site-data"
import { siteTitle, siteDescription } from "@/lib/seo"

export const dynamic = "force-dynamic"

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { profile } = await getSiteData()
  return {
    name: siteTitle(profile),
    short_name: "Shahroz Khan",
    description: siteDescription(profile),
    start_url: "/",
    display: "standalone",
    background_color: "#07070a",
    theme_color: "#07070a",
    icons: [
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  }
}
