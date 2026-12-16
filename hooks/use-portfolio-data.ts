"use client"

import { useMemo } from "react"
import type { SiteData } from "@/lib/site-types"

export function usePortfolioData(siteData: SiteData) {
  const visibility = siteData.visibility
  const profile = siteData.profile
  const skills = useMemo(
    () => (visibility.skills ? siteData.skills.filter((skill) => skill.visible !== false) : []),
    [siteData.skills, visibility.skills],
  )
  const projects = useMemo(
    () =>
      visibility.projects ? siteData.projects.filter((project) => project.visible !== false) : [],
    [siteData.projects, visibility.projects],
  )
  const reviews = useMemo(
    () => (visibility.reviews ? siteData.reviews.filter((review) => review.visible !== false) : []),
    [siteData.reviews, visibility.reviews],
  )
  const navigationSections = useMemo(
    () => [
      "home",
      ...(visibility.profile ? ["about"] : []),
      ...(visibility.skills ? ["skills"] : []),
      ...(visibility.projects ? ["projects"] : []),
      "contact",
    ],
    [visibility.profile, visibility.projects, visibility.skills],
  )

  return { siteData, visibility, profile, skills, projects, reviews, navigationSections }
}
