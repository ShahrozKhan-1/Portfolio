import "server-only"

import { get, put } from "@vercel/blob"
import { mkdir, readFile, writeFile } from "fs/promises"
import path from "path"
import type { Profile, Project, Review, SiteData, Skill } from "@/lib/site-types"
import { DEFAULT_SITE_DATA } from "@/lib/site-defaults"

const dataFilePath = path.join(process.cwd(), "data", "site-data.json")
const blobDataPath = "portfolio/site-data.json"

let writeQueue: Promise<unknown> = Promise.resolve()

export class SiteDataStorageError extends Error {}

function cloneDefaultData(): SiteData {
  return JSON.parse(JSON.stringify(DEFAULT_SITE_DATA)) as SiteData
}

async function ensureDataFile() {
  try {
    await readFile(dataFilePath, "utf8")
  } catch {
    await mkdir(path.dirname(dataFilePath), { recursive: true })
    await writeFile(dataFilePath, JSON.stringify(DEFAULT_SITE_DATA, null, 2), "utf8")
  }
}

function usesBlobStorage() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN)
}

function normalizeSiteData(data: Partial<SiteData> | null | undefined): SiteData {
  const fallback = cloneDefaultData()

  return {
    profile: {
      ...fallback.profile,
      ...(data?.profile ?? {}),
    },
    visibility: {
      ...fallback.visibility,
      ...(data?.visibility ?? {}),
    },
    skills:
      Array.isArray(data?.skills) && data.skills.length > 0
        ? data.skills.map((skill) => ({ ...skill, visible: skill.visible !== false }))
        : fallback.skills,
    projects:
      Array.isArray(data?.projects) && data.projects.length > 0
        ? data.projects.map((project, index) => {
            const seeded = fallback.projects.find((item) => item.id === project.id) ?? fallback.projects[index]
            return {
              ...(seeded ?? fallback.projects[0]),
              ...project,
              slug: typeof project.slug === "string" && project.slug.trim() ? project.slug.trim() : `${project.title ?? "project"}-${project.id}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
              imageUrl: typeof project.imageUrl === "string" ? project.imageUrl.trim() : "",
              gallery: Array.isArray(project.gallery) ? project.gallery : [],
              contributions: Array.isArray(project.contributions) ? project.contributions : [],
              features: Array.isArray(project.features) ? project.features : [],
              challenges: Array.isArray(project.challenges) ? project.challenges : [],
              results: Array.isArray(project.results) ? project.results : [],
              techStack: Array.isArray(project.techStack) ? project.techStack : String(project.tags ?? "").split(",").map((tag) => tag.trim()).filter(Boolean),
              liveUrl: typeof project.liveUrl === "string" ? project.liveUrl.trim() : "",
              repoUrl: typeof project.repoUrl === "string" ? project.repoUrl.trim() : "",
              status: project.status ?? "completed",
              visible: project.visible !== false,
              startDate: typeof project.startDate === "string" ? project.startDate : "",
              endDate: typeof project.endDate === "string" ? project.endDate : "",
            }
          })
        : fallback.projects,
    reviews:
      Array.isArray(data?.reviews) && data.reviews.length > 0
        ? data.reviews.map((review) => ({ ...review, visible: review.visible !== false }))
        : fallback.reviews,
  }
}

async function readSiteDataFile(): Promise<SiteData> {
  if (usesBlobStorage()) {
    try {
      const storedData = await get(blobDataPath, { access: "private", useCache: false })
      if (storedData?.stream) {
        const raw = await new Response(storedData.stream).text()
        return normalizeSiteData(JSON.parse(raw) as Partial<SiteData>)
      }
    } catch (error) {
      // A newly connected Blob store has no site-data object yet. Treat that
      // first read as an empty initialization and let the pending mutation
      // create the object. Re-throw configuration and network failures.
      const message = error instanceof Error ? error.message.toLowerCase() : ""
      const status = typeof error === "object" && error !== null && "status" in error ? error.status : undefined
      const isMissingBlob = status === 404 || message.includes("not found") || message.includes("does not exist")

      if (!isMissingBlob) {
        throw error
      }
    }

    return cloneDefaultData()
  }

  await ensureDataFile()
  const raw = await readFile(dataFilePath, "utf8")
  const parsed = JSON.parse(raw) as Partial<SiteData>
  return normalizeSiteData(parsed)
}

async function writeSiteDataFile(data: SiteData) {
  if (usesBlobStorage()) {
    await put(blobDataPath, JSON.stringify(data, null, 2), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
      cacheControlMaxAge: 60,
    })
    return
  }

  if (process.env.VERCEL) {
    throw new SiteDataStorageError(
      "Persistent storage is not configured. Create and connect a Vercel Blob store, then redeploy the site.",
    )
  }

  await mkdir(path.dirname(dataFilePath), { recursive: true })
  await writeFile(dataFilePath, JSON.stringify(data, null, 2), "utf8")
}

function queueWrite<T>(operation: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(operation, operation)
  writeQueue = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

function sortByOrder<T extends { orderIndex: number; id: number }>(items: T[]) {
  return [...items].sort((left, right) => left.orderIndex - right.orderIndex || left.id - right.id)
}

function nextId<T extends { id: number }>(items: T[]) {
  return items.reduce((max, item) => Math.max(max, item.id), 0) + 1
}

export async function getSiteData(): Promise<SiteData> {
  const data = await readSiteDataFile()
  return {
    profile: data.profile,
    visibility: data.visibility,
    skills: sortByOrder(data.skills),
    projects: sortByOrder(data.projects),
    reviews: sortByOrder(data.reviews),
  }
}

export async function replaceSiteData(data: SiteData) {
  await queueWrite(async () => {
    await writeSiteDataFile(normalizeSiteData(data))
  })
}

export async function updateVisibility(section: keyof SiteData["visibility"], visible: boolean) {
  await queueWrite(async () => {
    const current = await readSiteDataFile()
    await writeSiteDataFile({ ...current, visibility: { ...current.visibility, [section]: visible } })
  })
}

export async function updateProjectVisibility(id: number, visible: boolean) {
  await queueWrite(async () => {
    const current = await readSiteDataFile()
    await writeSiteDataFile({ ...current, projects: current.projects.map((project) => project.id === id ? { ...project, visible } : project) })
  })
}

export async function updateSkillVisibility(id: number, visible: boolean) {
  await queueWrite(async () => {
    const current = await readSiteDataFile()
    await writeSiteDataFile({
      ...current,
      skills: current.skills.map((skill) => (skill.id === id ? { ...skill, visible } : skill)),
    })
  })
}

export async function updateReviewVisibility(id: number, visible: boolean) {
  await queueWrite(async () => {
    const current = await readSiteDataFile()
    await writeSiteDataFile({
      ...current,
      reviews: current.reviews.map((review) => (review.id === id ? { ...review, visible } : review)),
    })
  })
}

export async function updateProfile(profile: Profile) {
  await queueWrite(async () => {
    const current = await readSiteDataFile()
    await writeSiteDataFile({
      ...current,
      profile: {
        ...current.profile,
        ...profile,
      },
    })
  })
}

export async function createSkill(skill: Omit<Skill, "id">) {
  await queueWrite(async () => {
    const current = await readSiteDataFile()
    const skills = sortByOrder(current.skills)
    skills.push({
      id: nextId(skills),
      ...skill,
    })
    await writeSiteDataFile({
      ...current,
      skills,
    })
  })
}

export async function updateSkill(id: number, skill: Omit<Skill, "id">) {
  await queueWrite(async () => {
    const current = await readSiteDataFile()
    await writeSiteDataFile({
      ...current,
      skills: current.skills.map((existing) => (existing.id === id ? { id, ...skill } : existing)),
    })
  })
}

export async function deleteSkill(id: number) {
  await queueWrite(async () => {
    const current = await readSiteDataFile()
    await writeSiteDataFile({
      ...current,
      skills: current.skills.filter((skill) => skill.id !== id),
    })
  })
}

export async function createProject(project: Omit<Project, "id">) {
  await queueWrite(async () => {
    const current = await readSiteDataFile()
    const projects = sortByOrder(current.projects)
    projects.push({
      id: nextId(projects),
      visible: true,
      ...project,
    })
    await writeSiteDataFile({
      ...current,
      projects,
    })
  })
}

export async function updateProject(id: number, project: Omit<Project, "id">) {
  await queueWrite(async () => {
    const current = await readSiteDataFile()
    await writeSiteDataFile({
      ...current,
      projects: current.projects.map((existing) => (existing.id === id ? { id, ...project } : existing)),
    })
  })
}

export async function deleteProject(id: number) {
  await queueWrite(async () => {
    const current = await readSiteDataFile()
    await writeSiteDataFile({
      ...current,
      projects: current.projects.filter((project) => project.id !== id),
    })
  })
}

export async function createReview(review: Omit<Review, "id">) {
  await queueWrite(async () => {
    const current = await readSiteDataFile()
    const reviews = sortByOrder(current.reviews)
    reviews.push({
      id: nextId(reviews),
      ...review,
    })
    await writeSiteDataFile({
      ...current,
      reviews,
    })
  })
}

export async function updateReview(id: number, review: Omit<Review, "id">) {
  await queueWrite(async () => {
    const current = await readSiteDataFile()
    await writeSiteDataFile({
      ...current,
      reviews: current.reviews.map((existing) => (existing.id === id ? { id, ...review } : existing)),
    })
  })
}

export async function deleteReview(id: number) {
  await queueWrite(async () => {
    const current = await readSiteDataFile()
    await writeSiteDataFile({
      ...current,
      reviews: current.reviews.filter((review) => review.id !== id),
    })
  })
}

export function normalizeProfileInput(profile: Partial<Profile>): Profile {
  return {
    name: profile.name?.trim() || DEFAULT_SITE_DATA.profile.name,
    role: profile.role?.trim() || DEFAULT_SITE_DATA.profile.role,
    headline: profile.headline?.trim() || DEFAULT_SITE_DATA.profile.headline,
    about: profile.about?.trim() || DEFAULT_SITE_DATA.profile.about,
    summary: profile.summary?.trim() || DEFAULT_SITE_DATA.profile.summary,
    email: profile.email?.trim() || DEFAULT_SITE_DATA.profile.email,
    location: profile.location?.trim() || DEFAULT_SITE_DATA.profile.location,
    githubUrl: profile.githubUrl?.trim() || DEFAULT_SITE_DATA.profile.githubUrl,
    linkedinUrl: profile.linkedinUrl?.trim() || DEFAULT_SITE_DATA.profile.linkedinUrl,
    imageUrl: profile.imageUrl?.trim() || DEFAULT_SITE_DATA.profile.imageUrl,
  }
}

export function parseOrderIndex(value: FormDataEntryValue | null, fallback = 0) {
  if (typeof value !== "string") {
    return fallback
  }

  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}
