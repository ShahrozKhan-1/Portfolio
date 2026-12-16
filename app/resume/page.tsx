import { Resume } from "@/components/site/resume"
import { getSiteData } from "@/lib/site-data"

export default async function ResumePage() {
  const { profile } = await getSiteData()
  return <Resume profile={profile} />
}
