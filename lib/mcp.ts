import "server-only"

import { z } from "zod/v4"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { revalidatePath } from "next/cache"
import {
  createProject,
  createReview,
  createSkill,
  deleteProject,
  deleteReview,
  deleteSkill,
  getSiteData,
  normalizeProfileInput,
  updateProfile,
  updateProject,
  updateProjectVisibility,
  updateReview,
  updateReviewVisibility,
  updateSkill,
  updateSkillVisibility,
  updateVisibility,
} from "@/lib/site-data"
import { validateProjectFields } from "@/lib/project-validation"
import type { Profile, Project, Review, Skill } from "@/lib/site-types"
import { uploadPortfolioImage } from "@/lib/cloudinary"

function textResult(value: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
  }
}

function errorResult(message: string) {
  return {
    isError: true,
    content: [{ type: "text" as const, text: JSON.stringify({ error: message }) }],
  }
}

function findById<T extends { id: number }>(items: T[], id: number, label: string) {
  const item = items.find((candidate) => candidate.id === id)
  if (!item) throw new Error(`${label} with id ${id} was not found.`)
  return item
}

function splitText(value: string | undefined, fallback: string[] = []) {
  if (typeof value !== "string") return fallback
  return value.split(/[,\n]/).map((item) => item.trim()).filter(Boolean)
}

const optionalProfile = {
  name: z.string().optional(),
  role: z.string().optional(),
  headline: z.string().optional(),
  about: z.string().optional(),
  summary: z.string().optional(),
  email: z.string().optional(),
  location: z.string().optional(),
  githubUrl: z.string().optional(),
  linkedinUrl: z.string().optional(),
  imageUrl: z.string().optional(),
}

const optionalSkill = {
  name: z.string().optional(),
  category: z.string().optional(),
  description: z.string().optional(),
  iconKey: z.string().optional(),
  accent: z.string().optional(),
  orderIndex: z.number().int().min(0).optional(),
  visible: z.boolean().optional(),
}

const optionalReview = {
  name: z.string().optional(),
  role: z.string().optional(),
  content: z.string().optional(),
  avatarUrl: z.string().optional(),
  rating: z.number().int().min(1).max(5).optional(),
  orderIndex: z.number().int().min(0).optional(),
  visible: z.boolean().optional(),
}

const optionalProject = {
  title: z.string().optional(),
  slug: z.string().optional(),
  description: z.string().optional(),
  longDescription: z.string().optional(),
  problem: z.string().optional(),
  solution: z.string().optional(),
  role: z.string().optional(),
  contributions: z.array(z.string()).optional(),
  features: z.array(z.string()).optional(),
  challenges: z.array(z.string()).optional(),
  results: z.array(z.string()).optional(),
  techStack: z.array(z.string()).optional(),
  tags: z.string().optional(),
  imageUrl: z.string().optional(),
  gallery: z.array(z.object({ url: z.string(), alt: z.string(), caption: z.string().optional() })).optional(),
  linkUrl: z.string().optional(),
  liveUrl: z.string().optional(),
  repoUrl: z.string().optional(),
  status: z.enum(["completed", "in-progress", "planned", "maintenance"]).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  orderIndex: z.number().int().min(0).optional(),
  visible: z.boolean().optional(),
}

export function createPortfolioMcpServer() {
  const server = new McpServer({ name: "portfolio-admin", version: "1.0.0" })

  server.registerTool("portfolio_read", {
    title: "Read complete portfolio",
    description: "Read the complete portfolio data, including profile, visibility states, skills, projects, case studies, reviews, identifiers, media and ordering.",
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }, async () => textResult(await getSiteData()))

  server.registerTool("profile_update", {
    title: "Update profile",
    description: "Partially update the portfolio profile. Fields omitted from the request remain unchanged.",
    inputSchema: optionalProfile,
  }, async (input) => {
    try {
      const current = await getSiteData()
      const updated = normalizeProfileInput({ ...current.profile, ...input })
      await updateProfile(updated)
      revalidatePath("/", "layout")
      revalidatePath("/admin")
      return textResult({ message: "Profile updated successfully.", profile: (await getSiteData()).profile })
    } catch (error) {
      return errorResult(error instanceof Error ? error.message : "Unable to update profile.")
    }
  })

  server.registerTool("skill_create", {
    title: "Create skill",
    description: "Create a portfolio skill.",
    inputSchema: {
      name: z.string(), category: z.string(), description: z.string(),
      iconKey: z.string().optional(), accent: z.string().optional(),
      orderIndex: z.number().int().min(0).optional(), visible: z.boolean().optional(),
    },
  }, async (input) => {
    if (!input.name || !input.category || !input.description) return errorResult("Name, category, and description are required.")
    await createSkill({
      name: input.name, category: input.category, description: input.description,
      iconKey: input.iconKey ?? "code", accent: input.accent ?? "from-blue-500 to-cyan-500",
      orderIndex: input.orderIndex ?? 0, visible: input.visible !== false,
    } as Omit<Skill, "id">)
    revalidatePath("/")
    revalidatePath("/admin")
    const data = await getSiteData()
    return textResult({ message: "Skill created successfully.", skill: data.skills.at(-1) })
  })

  server.registerTool("skill_update", {
    title: "Update skill",
    description: "Partially update a skill by numeric id. Omitted fields remain unchanged.",
    inputSchema: { id: z.number().int().positive(), ...optionalSkill },
  }, async ({ id, visible, ...changes }) => {
    try {
      const data = await getSiteData()
      const current = findById(data.skills, id, "Skill")
      await updateSkill(id, { ...current, ...changes, id: undefined } as unknown as Omit<Skill, "id">)
      if (typeof visible === "boolean") await updateSkillVisibility(id, visible)
      revalidatePath("/")
      revalidatePath("/admin")
      return textResult({ message: "Skill updated successfully.", skill: findById((await getSiteData()).skills, id, "Skill") })
    } catch (error) {
      return errorResult(error instanceof Error ? error.message : "Unable to update skill.")
    }
  })

  server.registerTool("skill_delete", {
    title: "Delete skill",
    description: "Permanently delete a skill. Requires confirmation.",
    inputSchema: { id: z.number().int().positive(), confirmed: z.literal(true) },
  }, async ({ id, confirmed }) => {
    try {
      if (!confirmed) return errorResult("Deletion was not confirmed.")
      const data = await getSiteData()
      findById(data.skills, id, "Skill")
      await deleteSkill(id)
      revalidatePath("/")
      revalidatePath("/admin")
      return textResult({ message: "Skill deleted successfully.", id })
    } catch (error) {
      return errorResult(error instanceof Error ? error.message : "Unable to delete skill.")
    }
  })

  server.registerTool("skill_set_visibility", {
    title: "Show or hide skill",
    description: "Persistently show or hide one individual skill without deleting it.",
    inputSchema: { id: z.number().int().positive(), visible: z.boolean() },
  }, async ({ id, visible }) => {
    try {
      findById((await getSiteData()).skills, id, "Skill")
      await updateSkillVisibility(id, visible)
      revalidatePath("/")
      revalidatePath("/admin")
      return textResult({ message: visible ? "Skill is now visible." : "Skill is now hidden.", id, visible })
    } catch (error) {
      return errorResult(error instanceof Error ? error.message : "Unable to update skill visibility.")
    }
  })

  server.registerTool("project_create", {
    title: "Create project case study",
    description: "Create a complete project record and case study.",
    inputSchema: {
      ...optionalProject,
      title: z.string(),
      slug: z.string().optional(),
      description: z.string(),
      tags: z.string(),
    },
  }, async (input) => {
    try {
      const slug = input.slug || input.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
      const project: Omit<Project, "id"> = {
        title: input.title, slug, description: input.description,
        longDescription: input.longDescription ?? "", problem: input.problem ?? "", solution: input.solution ?? "",
        role: input.role ?? "", contributions: input.contributions ?? [], features: input.features ?? [],
        challenges: input.challenges ?? [], results: input.results ?? [], techStack: input.techStack ?? [],
        tags: input.tags, imageUrl: input.imageUrl ?? "", gallery: input.gallery ?? [],
        linkUrl: input.linkUrl ?? "", liveUrl: input.liveUrl ?? "", repoUrl: input.repoUrl ?? "",
        status: input.status ?? "completed", startDate: input.startDate ?? "", endDate: input.endDate ?? "",
        orderIndex: input.orderIndex ?? 0, visible: input.visible !== false,
      }
      const validationError = validateProjectFields({
        title: project.title, slug: project.slug, description: project.description,
        longDescription: project.longDescription, tags: project.tags, imageUrl: project.imageUrl ?? "",
        linkUrl: project.linkUrl, liveUrl: project.liveUrl, repoUrl: project.repoUrl,
        status: project.status, startDate: project.startDate, endDate: project.endDate,
      })
      if (validationError) return errorResult(validationError)
      await createProject(project)
      revalidatePath("/")
      revalidatePath("/admin")
      revalidatePath(`/projects/${slug}`)
      const data = await getSiteData()
      return textResult({ message: "Project created successfully.", project: data.projects.find((item) => item.slug === slug) })
    } catch (error) {
      return errorResult(error instanceof Error ? error.message : "Unable to create project.")
    }
  })

  server.registerTool("project_update", {
    title: "Update project case study",
    description: "Partially update a project and its complete case study by numeric id.",
    inputSchema: { id: z.number().int().positive(), ...optionalProject },
  }, async ({ id, visible, ...changes }) => {
    try {
      const data = await getSiteData()
      const current = findById(data.projects, id, "Project")
      const merged = { ...current, ...changes, visible: typeof visible === "boolean" ? visible : current.visible !== false }
      const projectValidation = {
        title: merged.title ?? current.title,
        slug: merged.slug ?? current.slug,
        description: merged.description ?? current.description,
        longDescription: merged.longDescription ?? current.longDescription,
        tags: merged.tags ?? current.tags,
        imageUrl: merged.imageUrl ?? current.imageUrl ?? "",
        linkUrl: merged.linkUrl ?? current.linkUrl,
        liveUrl: merged.liveUrl ?? current.liveUrl,
        repoUrl: merged.repoUrl ?? current.repoUrl,
        status: merged.status ?? current.status,
        startDate: merged.startDate ?? current.startDate,
        endDate: merged.endDate ?? current.endDate,
      }
      const validationError = validateProjectFields({
        ...projectValidation,
      })
      if (validationError) return errorResult(validationError)
      await updateProject(id, merged as Omit<Project, "id">)
      revalidatePath("/")
      revalidatePath("/admin")
      revalidatePath(`/projects/${merged.slug}`)
      return textResult({ message: "Project updated successfully.", project: findById((await getSiteData()).projects, id, "Project") })
    } catch (error) {
      return errorResult(error instanceof Error ? error.message : "Unable to update project.")
    }
  })

  server.registerTool("project_set_visibility", {
    title: "Show or hide project",
    description: "Persistently show or hide one project and its case study without deleting it.",
    inputSchema: { id: z.number().int().positive(), visible: z.boolean() },
  }, async ({ id, visible }) => {
    try {
      findById((await getSiteData()).projects, id, "Project")
      await updateProjectVisibility(id, visible)
      revalidatePath("/")
      revalidatePath("/admin")
      revalidatePath("/projects/[slug]", "page")
      return textResult({ message: visible ? "Project is now visible." : "Project is now hidden.", id, visible })
    } catch (error) {
      return errorResult(error instanceof Error ? error.message : "Unable to update project visibility.")
    }
  })

  server.registerTool("project_delete", {
    title: "Delete project",
    description: "Permanently delete a project and complete case study. Requires confirmation.",
    inputSchema: { id: z.number().int().positive(), confirmed: z.literal(true) },
  }, async ({ id }) => {
    try {
      findById((await getSiteData()).projects, id, "Project")
      await deleteProject(id)
      revalidatePath("/")
      revalidatePath("/admin")
      return textResult({ message: "Project deleted successfully.", id })
    } catch (error) {
      return errorResult(error instanceof Error ? error.message : "Unable to delete project.")
    }
  })

  server.registerTool("review_create", {
    title: "Create testimonial",
    description: "Create a testimonial or review.",
    inputSchema: {
      name: z.string(), role: z.string(), content: z.string(), avatarUrl: z.string(),
      rating: z.number().int().min(1).max(5).optional(), orderIndex: z.number().int().min(0).optional(),
      visible: z.boolean().optional(),
    },
  }, async (input) => {
    await createReview({
      name: input.name, role: input.role, content: input.content, avatarUrl: input.avatarUrl,
      rating: input.rating ?? 5, orderIndex: input.orderIndex ?? 0, visible: input.visible !== false,
    } as Omit<Review, "id">)
    revalidatePath("/")
    revalidatePath("/admin")
    return textResult({ message: "Review created successfully.", review: (await getSiteData()).reviews.at(-1) })
  })

  server.registerTool("review_update", {
    title: "Update testimonial",
    description: "Partially update a testimonial by numeric id.",
    inputSchema: { id: z.number().int().positive(), ...optionalReview },
  }, async ({ id, visible, ...changes }) => {
    try {
      const data = await getSiteData()
      const current = findById(data.reviews, id, "Review")
      await updateReview(id, { ...current, ...changes, visible: typeof visible === "boolean" ? visible : current.visible !== false } as Omit<Review, "id">)
      revalidatePath("/")
      revalidatePath("/admin")
      return textResult({ message: "Review updated successfully.", review: findById((await getSiteData()).reviews, id, "Review") })
    } catch (error) {
      return errorResult(error instanceof Error ? error.message : "Unable to update review.")
    }
  })

  server.registerTool("review_set_visibility", {
    title: "Show or hide testimonial",
    description: "Persistently show or hide one testimonial without deleting it.",
    inputSchema: { id: z.number().int().positive(), visible: z.boolean() },
  }, async ({ id, visible }) => {
    try {
      findById((await getSiteData()).reviews, id, "Review")
      await updateReviewVisibility(id, visible)
      revalidatePath("/")
      revalidatePath("/admin")
      return textResult({ message: visible ? "Review is now visible." : "Review is now hidden.", id, visible })
    } catch (error) {
      return errorResult(error instanceof Error ? error.message : "Unable to update review visibility.")
    }
  })

  server.registerTool("review_delete", {
    title: "Delete testimonial",
    description: "Permanently delete a testimonial. Requires confirmation.",
    inputSchema: { id: z.number().int().positive(), confirmed: z.literal(true) },
  }, async ({ id }) => {
    try {
      findById((await getSiteData()).reviews, id, "Review")
      await deleteReview(id)
      revalidatePath("/")
      revalidatePath("/admin")
      return textResult({ message: "Review deleted successfully.", id })
    } catch (error) {
      return errorResult(error instanceof Error ? error.message : "Unable to delete review.")
    }
  })

  server.registerTool("section_set_visibility", {
    title: "Show or hide portfolio section",
    description: "Hide or unhide the profile/about, skills, projects, or reviews section.",
    inputSchema: {
      section: z.enum(["profile", "skills", "projects", "reviews"]),
      visible: z.boolean(),
      confirmed: z.boolean().optional(),
    },
  }, async ({ section, visible, confirmed }) => {
    if (!visible && confirmed !== true) return errorResult("Hiding a section requires confirmed=true.")
    await updateVisibility(section, visible)
    revalidatePath("/")
    revalidatePath("/admin")
    return textResult({ message: visible ? `${section} section is now visible.` : `${section} section is now hidden.`, section, visible })
  })

  server.registerTool("media_upload", {
    title: "Upload portfolio image",
    description: "Upload a JPG, PNG, WebP, or AVIF image as data to existing Cloudinary portfolio storage. Arbitrary file paths are not accepted.",
    inputSchema: {
      dataUrl: z.string().describe("Data URL such as data:image/png;base64,..."),
      folder: z.enum(["projects", "profile", "testimonials"]),
      filename: z.string().optional(),
    },
  }, async ({ dataUrl, folder, filename }) => {
    try {
      const match = /^data:(image\/(?:jpeg|png|webp|avif));base64,([A-Za-z0-9+/=\r\n]+)$/.exec(dataUrl)
      if (!match) return errorResult("Only base64 data URLs for JPG, PNG, WebP, or AVIF images are accepted.")
      const buffer = Buffer.from(match[2], "base64")
      const type = match[1]
      const file = new File([buffer], filename || "portfolio-upload", { type })
      const upload = await uploadPortfolioImage(file, folder)
      return textResult({ message: "Image uploaded successfully.", url: upload.secure_url, public_id: upload.public_id })
    } catch (error) {
      return errorResult(error instanceof Error ? error.message : "Image upload failed.")
    }
  })

  server.registerTool("portfolio_audit", {
    title: "Audit supported portfolio resources",
    description: "Report supported resource coverage and explicitly unsupported capabilities discovered in the current application.",
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }, async () => textResult({
    supported: ["profile", "section visibility", "skills", "skill visibility", "projects and complete case studies", "project visibility", "testimonials", "testimonial visibility", "ordering fields", "Cloudinary image upload"],
    unsupported_or_unverified: [
      "No administratively managed navigation records or footer records exist.",
      "No administratively managed SEO metadata records exist; SEO constants are source-code configuration.",
      "No managed enquiries or stored submissions exist; contact form sends email via Resend.",
      "No public publishing lifecycle beyond project/skill/testimonial/section visibility exists.",
      "No asset deletion API exists; Cloudinary assets should be removed separately if desired.",
    ],
  }))

  return server
}
