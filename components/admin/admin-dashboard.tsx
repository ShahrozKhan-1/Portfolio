"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ExternalLink, Eye, EyeOff, LogOut, Pencil, Plus, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import type { Project, Review, SiteData, Skill } from "@/lib/site-types"
import { cn } from "@/lib/utils"
import { ImageUpload } from "@/components/admin/image-upload"

type Status = {
  type: "success" | "error"
  message: string
} | null

type StatusType = "success" | "error"

type MutationName = "profile" | "skill" | "project" | "review" | "delete" | "settings"

type DeleteTarget = {
  kind: "skill" | "project" | "review"
  id: number
  label: string
}

function SectionTitle({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="font-display text-2xl tracking-tight text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium text-foreground/85">{label}</span>
      {children}
    </label>
  )
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-muted-foreground">
      {message}
    </div>
  )
}

function splitTags(tags: string) {
  return tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean)
}

function lines(values: string[]) {
  return values.join("\n")
}

function ProjectFormDialog({
  open,
  onOpenChange,
  project,
  saving,
  submitFormData,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  project?: Project | null
  saving: boolean
  submitFormData: (args: { endpoint: string; method: "POST" | "PATCH"; formData: FormData; mutation: MutationName; successMessage: string }) => Promise<boolean>
}) {
  const editing = Boolean(project)
  const value = (key: keyof Project, fallback: string | number = ""): string | number => {
    const current = project?.[key]
    return typeof current === "string" || typeof current === "number" ? current : fallback
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] min-h-0 max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit project" : "Add project"}</DialogTitle>
          <DialogDescription>{editing ? "Update the project details shown across your portfolio." : "Create a complete project case study for your portfolio."}</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-6" onSubmit={async (event) => {
          event.preventDefault()
          const form = event.currentTarget
          const ok = await submitFormData({
            endpoint: editing ? `/api/admin/projects/${project?.id}` : "/api/admin/projects",
            method: editing ? "PATCH" : "POST",
            formData: new FormData(form),
            mutation: "project",
            successMessage: editing ? "Project updated successfully." : "Project added successfully.",
          })
          if (ok) onOpenChange(false)
        }}>
          <section className="grid gap-4 rounded-xl border bg-muted/20 p-4 md:grid-cols-2">
            <div className="md:col-span-2"><h3 className="font-semibold">Overview</h3><p className="text-sm text-muted-foreground">The essentials visitors see first.</p></div>
            <Field label="Project title"><Input name="title" defaultValue={value("title")} placeholder="e.g. VisionIMS" required /></Field>
            <Field label="Slug"><Input name="slug" defaultValue={value("slug")} placeholder="visionims" required /></Field>
            <Field label="Short description"><Textarea name="description" defaultValue={value("description")} className="min-h-24 md:col-span-2" placeholder="What does this project do?" required /></Field>
            <Field label="Status"><select name="status" defaultValue={value("status", "completed")} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" required><option value="completed">Completed</option><option value="in-progress">In progress</option><option value="planned">Planned</option><option value="maintenance">Maintenance</option></select></Field>
            <Field label="Display order"><Input name="orderIndex" type="number" min={0} defaultValue={value("orderIndex", 0)} /></Field>
          </section>

          <section className="grid gap-4 rounded-xl border bg-muted/20 p-4 md:grid-cols-2">
            <div className="md:col-span-2"><h3 className="font-semibold">Media and links</h3><p className="text-sm text-muted-foreground">Add a thumbnail, gallery, and useful destinations.</p></div>
            <Field label="Thumbnail"><ImageUpload name="imageUrl" initialValue={String(value("imageUrl"))} /></Field>
            <Field label="Gallery"><ImageUpload name="gallery" multiple initialValue={project ? project.gallery.map((image) => image.url).join("\n") : ""} /></Field>
            <Field label="Project link"><Input name="linkUrl" type="url" defaultValue={value("linkUrl")} placeholder="https://..." /></Field>
            <Field label="Live URL"><Input name="liveUrl" type="url" defaultValue={value("liveUrl")} placeholder="https://..." /></Field>
            <Field label="Repository URL"><Input name="repoUrl" type="url" defaultValue={value("repoUrl")} placeholder="https://github.com/..." /></Field>
          </section>

          <section className="grid gap-4 rounded-xl border bg-muted/20 p-4 md:grid-cols-2">
            <div className="md:col-span-2"><h3 className="font-semibold">Project story</h3><p className="text-sm text-muted-foreground">Give the case study enough context to feel credible.</p></div>
            <Field label="Long description"><Textarea name="longDescription" defaultValue={value("longDescription")} className="min-h-28 md:col-span-2" /></Field>
            <Field label="Problem"><Textarea name="problem" defaultValue={value("problem")} className="min-h-24" /></Field>
            <Field label="Solution"><Textarea name="solution" defaultValue={value("solution")} className="min-h-24" /></Field>
            <Field label="Your role"><Input name="role" defaultValue={value("role")} placeholder="e.g. Full-stack developer" /></Field>
            <Field label="Tech stack"><Input name="techStack" defaultValue={project?.techStack.join(", ")} placeholder="Django, PostgreSQL, Docker" /></Field>
            <Field label="Tags"><Input name="tags" defaultValue={value("tags")} placeholder="backend, SaaS, APIs" required /></Field>
            <Field label="Start month"><Input name="startDate" type="month" defaultValue={value("startDate")} /></Field>
            <Field label="End month"><Input name="endDate" type="month" defaultValue={value("endDate")} /></Field>
          </section>

          <section className="grid gap-4 rounded-xl border bg-muted/20 p-4 md:grid-cols-2">
            <div className="md:col-span-2"><h3 className="font-semibold">Details</h3><p className="text-sm text-muted-foreground">Use one item per line. These power the detailed project page.</p></div>
            <Field label="Contributions"><Textarea name="contributions" defaultValue={project ? lines(project.contributions) : ""} /></Field>
            <Field label="Features"><Textarea name="features" defaultValue={project ? lines(project.features) : ""} /></Field>
            <Field label="Challenges"><Textarea name="challenges" defaultValue={project ? lines(project.challenges) : ""} /></Field>
            <Field label="Results"><Textarea name="results" defaultValue={project ? lines(project.results) : ""} /></Field>
          </section>
          <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? "Saving..." : editing ? "Save changes" : "Add project"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function panelBorder() {
  return "border border-white/10 bg-white/[0.035] shadow-[0_30px_90px_-50px_rgba(0,0,0,0.9)] backdrop-blur-xl"
}

function itemCard() {
  return "rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:border-primary/40"
}

export default function AdminDashboard({ data }: { data: SiteData }) {
  const router = useRouter()
  const [status, setStatus] = useState<Status>(null)
  const [saving, setSaving] = useState<MutationName | null>(null)

  const [addSkillOpen, setAddSkillOpen] = useState(false)
  const [addProjectOpen, setAddProjectOpen] = useState(false)
  const [addReviewOpen, setAddReviewOpen] = useState(false)

  const [editingSkill, setEditingSkill] = useState<Skill | null>(null)
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [editingReview, setEditingReview] = useState<Review | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [deleting, setDeleting] = useState(false)

  const handleStatus = (type: StatusType, message: string) => {
    setStatus({ type, message })
  }

  const submitJson = async ({
    endpoint,
    method,
    payload,
    mutation,
    successMessage,
  }: {
    endpoint: string
    method: "POST" | "PUT" | "PATCH" | "DELETE"
    payload?: Record<string, string | number | boolean>
    mutation: MutationName
    successMessage: string
  }): Promise<boolean> => {
    setSaving(mutation)
    setStatus(null)

    try {
      const response = await fetch(endpoint, {
        method,
        headers: payload ? { "Content-Type": "application/json" } : undefined,
        body: payload ? JSON.stringify(payload) : undefined,
      })

      const result = (await response.json().catch(() => ({}))) as { message?: string; error?: string }

      if (!response.ok) {
        throw new Error(result.error || "Something went wrong")
      }

      handleStatus("success", result.message || successMessage)
      router.refresh()
      return true
    } catch (error) {
      handleStatus("error", error instanceof Error ? error.message : "Something went wrong")
      return false
    } finally {
      setSaving(null)
    }
  }

  const submitFormData = async ({
    endpoint,
    method,
    formData,
    mutation,
    successMessage,
  }: {
    endpoint: string
    method: "POST" | "PUT" | "PATCH"
    formData: FormData
    mutation: MutationName
    successMessage: string
  }): Promise<boolean> => {
    setSaving(mutation)
    setStatus(null)

    try {
      const response = await fetch(endpoint, {
        method,
        body: formData,
      })

      const result = (await response.json().catch(() => ({}))) as { message?: string; error?: string }

      if (!response.ok) {
        throw new Error(result.error || "Something went wrong")
      }

      handleStatus("success", result.message || successMessage)
      router.refresh()
      return true
    } catch (error) {
      handleStatus("error", error instanceof Error ? error.message : "Something went wrong")
      return false
    } finally {
      setSaving(null)
    }
  }

  const toggleSection = async (section: keyof SiteData["visibility"]) => {
    await submitJson({ endpoint: "/api/admin/settings", method: "PATCH", payload: { section, visible: !data.visibility[section] }, mutation: "settings", successMessage: "Section visibility updated" })
  }

  const toggleProject = async (project: Project) => {
    await submitJson({ endpoint: `/api/admin/projects/${project.id}/visibility`, method: "PATCH", payload: { visible: project.visible === false }, mutation: "project", successMessage: "Project visibility updated" })
  }

  const toggleSkill = async (skill: Skill) => {
    await submitJson({ endpoint: `/api/admin/skills/${skill.id}/visibility`, method: "PATCH", payload: { visible: skill.visible === false }, mutation: "skill", successMessage: "Skill visibility updated" })
  }

  const toggleReview = async (review: Review) => {
    await submitJson({ endpoint: `/api/admin/reviews/${review.id}/visibility`, method: "PATCH", payload: { visible: review.visible === false }, mutation: "review", successMessage: "Review visibility updated" })
  }

  const requestDelete = (target: DeleteTarget) => {
    setStatus(null)
    setDeleteTarget(target)
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)

    const endpoint = {
      skill: `/api/admin/skills/${deleteTarget.id}`,
      project: `/api/admin/projects/${deleteTarget.id}`,
      review: `/api/admin/reviews/${deleteTarget.id}`,
    }[deleteTarget.kind]

    const label = deleteTarget.kind[0].toUpperCase() + deleteTarget.kind.slice(1)

    const ok = await submitJson({
      endpoint,
      method: "DELETE",
      mutation: "delete",
      successMessage: `${label} deleted successfully.`,
    })

    setDeleting(false)
    if (ok) setDeleteTarget(null)
  }

  const currentTagsCount = data.projects.reduce((total, project) => total + splitTags(project.tags).length, 0)

  return (
    <div className="relative min-h-screen px-4 py-10 text-foreground md:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className={cn("relative overflow-hidden rounded-[2rem] p-6 sm:p-8", panelBorder())}>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-28 size-72 rounded-full bg-primary/10 blur-3xl"
          />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-primary font-display text-sm font-bold text-primary-foreground">
                  SK
                </span>
                <p className="eyebrow text-primary">Admin panel</p>
              </div>
              <h1 className="mt-5 font-display text-3xl tracking-tight sm:text-4xl">
                Portfolio content manager
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Update your profile, then add, edit or remove skills, projects and reviews. Images are stored
                securely in Cloudinary.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild variant="outline" className="gap-2">
                <Link href="/" target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  View site
                  <span className="sr-only">(opens in a new tab)</span>
                </Link>
              </Button>
              <form action="/api/admin/logout" method="post">
                <Button type="submit" variant="destructive" className="gap-2">
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Logout
                </Button>
              </form>
            </div>
          </div>

          {status ? (
            <div
              role="status"
              aria-live="polite"
              className={cn(
                "relative mt-6 rounded-2xl border p-4 text-sm",
                status.type === "success"
                  ? "border-primary/25 bg-primary/10 text-primary"
                  : "border-red-400/30 bg-red-500/10 text-red-200",
              )}
            >
              {status.message}
            </div>
          ) : null}

          <div className="relative mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Skills", value: data.skills.length },
              { label: "Projects", value: data.projects.length },
              { label: "Reviews", value: data.reviews.length },
              { label: "Tags", value: currentTagsCount },
            ].map((item) => (
              <Card key={item.label} className="border-0 bg-white/[0.04]">
                <CardContent className="p-4">
                  <div className="font-display text-3xl tracking-tight text-primary">{item.value}</div>
                  <div className="mt-1 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
                    {item.label}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </header>

        <Card className={`${panelBorder()} mb-6`}>
          <CardContent className="p-5 md:p-6">
            <div className="flex flex-col gap-1 border-b border-white/10 pb-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-foreground">Public sections</h2>
                <Badge variant="secondary" className="font-normal">Controls homepage visibility</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Choose which areas visitors can see. Changes are saved automatically.
              </p>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(["profile", "skills", "projects", "reviews"] as const).map((section) => {
                const visible = data.visibility?.[section] !== false
                return (
                  <div
                    key={section}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors",
                      visible
                        ? "border-primary/25 bg-primary/[0.07]"
                        : "border-white/10 bg-white/[0.03]",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", visible ? "bg-primary/15 text-primary" : "bg-white/[0.06] text-muted-foreground")}>
                        {visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold capitalize text-foreground">{section}</p>
                        <p className="text-xs text-muted-foreground">{visible ? "Visible on site" : "Hidden from site"}</p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant={visible ? "outline" : "secondary"}
                      size="sm"
                      className="shrink-0"
                      onClick={() => toggleSection(section)}
                      disabled={saving !== null}
                      aria-label={`${visible ? "Hide" : "Show"} ${section} section`}
                    >
                      {visible ? "Hide" : "Show"}
                    </Button>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
        <Tabs defaultValue="profile" className="w-full">
          <TabsList className="grid w-full grid-cols-2 gap-1 sm:grid-cols-4">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="skills">Skills ({data.skills.length})</TabsTrigger>
            <TabsTrigger value="projects">Projects ({data.projects.length})</TabsTrigger>
            <TabsTrigger value="reviews">Reviews ({data.reviews.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="profile">
            <Card className={panelBorder()}>
              <CardContent className="p-6 md:p-8">
                <SectionTitle
                  title="About me"
                  description="Update the hero, about section, and contact information in one place."
                />
                <form
                  className="grid gap-4 md:grid-cols-2"
                  onSubmit={async (event) => {
                    event.preventDefault()
                    const formData = new FormData(event.currentTarget)
                    await submitFormData({
                      endpoint: "/api/admin/profile",
                      method: "PUT",
                      formData,
                      mutation: "profile",
                      successMessage: "Profile updated successfully.",
                    })
                  }}
                >
                  <Field label="Name">
                    <Input name="name" defaultValue={data.profile.name} required />
                  </Field>
                  <Field label="Role">
                    <Input name="role" defaultValue={data.profile.role} required />
                  </Field>
                  <Field label="Headline">
                    <Textarea name="headline" defaultValue={data.profile.headline} className="md:col-span-2" required />
                  </Field>
                  <Field label="About">
                    <Textarea
                      name="about"
                      defaultValue={data.profile.about}
                      className="md:col-span-2 min-h-[120px]"
                      required
                    />
                  </Field>
                  <Field label="Summary">
                    <Textarea
                      name="summary"
                      defaultValue={data.profile.summary}
                      className="md:col-span-2 min-h-[120px]"
                      required
                    />
                  </Field>
                  <Field label="Email">
                    <Input type="email" name="email" defaultValue={data.profile.email} required />
                  </Field>
                  <Field label="Location">
                    <Input name="location" defaultValue={data.profile.location} required />
                  </Field>
                  <Field label="GitHub URL">
                    <Input name="githubUrl" defaultValue={data.profile.githubUrl} required />
                  </Field>
                  <Field label="LinkedIn URL">
                    <Input name="linkedinUrl" defaultValue={data.profile.linkedinUrl} required />
                  </Field>
                  <Field label="Profile image">
                    <ImageUpload name="imageUrl" folder="profile" initialValue={data.profile.imageUrl} />
                  </Field>
                  <div className="md:col-span-2 flex justify-end">
                    <Button type="submit" disabled={saving === "profile"} className="rounded-full">
                      {saving === "profile" ? "Saving..." : "Save profile"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="skills">
            <Card className={panelBorder()}>
              <CardContent className="p-6 md:p-8">
                <SectionTitle
                  title="Skills"
                  description="Add, edit, or remove the skills you want to show on the homepage."
                  action={
                    <Dialog open={addSkillOpen} onOpenChange={setAddSkillOpen}>
                      <DialogTrigger asChild>
                        <Button type="button" className="gap-2 rounded-full">
                          <Plus className="h-4 w-4" />
                          Add skill
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-xl">
                        <DialogHeader>
                          <DialogTitle>Add skill</DialogTitle>
                          <DialogDescription>Add a new skill card to the homepage.</DialogDescription>
                        </DialogHeader>
                        <form
                          className="grid gap-4 md:grid-cols-2"
                          onSubmit={async (event) => {
                            event.preventDefault()
                            const form = event.currentTarget
                            const formData = new FormData(form)
                            const ok = await submitFormData({
                              endpoint: "/api/admin/skills",
                              method: "POST",
                              formData,
                              mutation: "skill",
                              successMessage: "Skill added successfully.",
                            })
                            if (ok) {
                              form.reset()
                              setAddSkillOpen(false)
                            }
                          }}
                        >
                          <Field label="Skill name">
                            <Input name="name" placeholder="e.g. Python" required />
                          </Field>
                          <Field label="Category">
                            <Input name="category" placeholder="e.g. Language" required />
                          </Field>
                          <Field label="Description">
                            <Textarea name="description" className="md:col-span-2 min-h-[96px]" required />
                          </Field>
                          <Field label="Icon key">
                            <Input name="iconKey" placeholder="code, server, database, zap, terminal..." required />
                          </Field>
                          <Field label="Accent">
                            <Input name="accent" placeholder="from-lime-300 to-emerald-400" required />
                          </Field>
                          <Field label="Order">
                            <Input name="orderIndex" type="number" defaultValue={0} />
                          </Field>
                          <DialogFooter className="md:col-span-2">
                            <Button type="submit" disabled={saving === "skill"} className="rounded-full">
                              {saving === "skill" ? "Adding..." : "Add skill"}
                            </Button>
                          </DialogFooter>
                        </form>
                      </DialogContent>
                    </Dialog>
                  }
                />

                {data.skills.length === 0 ? (
                  <EmptyState message="No skills yet. Add one to get started." />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {data.skills.map((skill) => (
                      <div key={skill.id} className={itemCard()}>
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <h3 className="font-semibold">{skill.name}</h3>
                            <p className="text-sm text-muted-foreground">
                              {skill.category} Â· {skill.iconKey}
                            </p>
                            <p className="mt-2 text-sm text-foreground/85">{skill.description}</p>
                          </div>
                          <div className="flex shrink-0 gap-2">
                            <Button type="button" variant="outline" size="icon" className="h-8 w-8 bg-transparent" aria-label={`${skill.visible === false ? "Show" : "Hide"} ${skill.name}`} onClick={() => toggleSkill(skill)} disabled={saving !== null}>
                              {skill.visible === false ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 bg-transparent"
                              aria-label={`Edit ${skill.name}`}
                              onClick={() => setEditingSkill(skill)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon"
                              className="h-8 w-8"
                              aria-label={`Delete ${skill.name}`}
                              onClick={() => requestDelete({ kind: "skill", id: skill.id, label: skill.name })}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="projects">
            <Card className={panelBorder()}>
              <CardContent className="p-6 md:p-8">
                <SectionTitle
                  title="Projects"
                  description="Manage the portfolio project cards that appear on the homepage."
                  action={
                    <>
                      <Button type="button" className="gap-2 rounded-full" onClick={() => setAddProjectOpen(true)}><Plus className="h-4 w-4" />Add project</Button>
                      <ProjectFormDialog open={addProjectOpen} onOpenChange={setAddProjectOpen} saving={saving === "project"} submitFormData={submitFormData} />
                    </>
                  }
                />

                {data.projects.length === 0 ? (
                  <EmptyState message="No projects yet. Add one to get started." />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {data.projects.map((project) => (
                      <div key={project.id} className={itemCard()}>
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <h3 className="font-semibold">{project.title}</h3>
                            <p className="mt-1 truncate text-sm text-muted-foreground">
                              {project.linkUrl || "No link"}
                            </p>
                            <p className="mt-2 text-sm text-foreground/85">{project.description}</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {splitTags(project.tags).map((tag) => (
                                <Badge key={tag} variant="secondary">
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          </div>
                          <div className="flex shrink-0 gap-2">
                            <Button type="button" variant="outline" size="icon" className="h-8 w-8 bg-transparent" aria-label={`${project.visible === false ? "Show" : "Hide"} ${project.title}`} onClick={() => toggleProject(project)} disabled={saving !== null}>
                              {project.visible === false ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 bg-transparent"
                              aria-label={`Edit ${project.title}`}
                              onClick={() => setEditingProject(project)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon"
                              className="h-8 w-8"
                              aria-label={`Delete ${project.title}`}
                              onClick={() => requestDelete({ kind: "project", id: project.id, label: project.title })}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="reviews">
            <Card className={panelBorder()}>
              <CardContent className="p-6 md:p-8">
                <SectionTitle
                  title="Reviews"
                  description="Publish client feedback and control how it appears on the site."
                  action={
                    <Dialog open={addReviewOpen} onOpenChange={setAddReviewOpen}>
                      <DialogTrigger asChild>
                        <Button type="button" className="gap-2 rounded-full">
                          <Plus className="h-4 w-4" />
                          Add review
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-xl">
                        <DialogHeader>
                          <DialogTitle>Add review</DialogTitle>
                          <DialogDescription>Publish a new piece of client feedback.</DialogDescription>
                        </DialogHeader>
                        <form
                          className="grid gap-4 md:grid-cols-2"
                          onSubmit={async (event) => {
                            event.preventDefault()
                            const form = event.currentTarget
                            const formData = new FormData(form)
                            const ok = await submitFormData({
                              endpoint: "/api/admin/reviews",
                              method: "POST",
                              formData,
                              mutation: "review",
                              successMessage: "Review added successfully.",
                            })
                            if (ok) {
                              form.reset()
                              setAddReviewOpen(false)
                            }
                          }}
                        >
                          <Field label="Reviewer name">
                            <Input name="name" placeholder="e.g. Sarah Johnson" required />
                          </Field>
                          <Field label="Role">
                            <Input name="role" placeholder="e.g. CEO, TechStart" required />
                          </Field>
                          <Field label="Content">
                            <Textarea name="content" className="md:col-span-2 min-h-[96px]" required />
                          </Field>
                          <Field label="Avatar image">
                            <ImageUpload name="avatarUrl" folder="testimonials" />
                          </Field>
                          <Field label="Rating">
                            <Input name="rating" type="number" min={1} max={5} defaultValue={5} />
                          </Field>
                          <Field label="Order">
                            <Input name="orderIndex" type="number" defaultValue={0} />
                          </Field>
                          <DialogFooter className="md:col-span-2">
                            <Button type="submit" disabled={saving === "review"} className="rounded-full">
                              {saving === "review" ? "Adding..." : "Add review"}
                            </Button>
                          </DialogFooter>
                        </form>
                      </DialogContent>
                    </Dialog>
                  }
                />

                {data.reviews.length === 0 ? (
                  <EmptyState message="No reviews yet. Add one to get started." />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {data.reviews.map((review) => (
                      <div key={review.id} className={itemCard()}>
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <h3 className="font-semibold">{review.name}</h3>
                            <p className="text-sm text-muted-foreground">{review.role}</p>
                            <p className="mt-2 text-sm text-foreground/85">{review.content}</p>
                            <div className="mt-3 flex gap-1 text-yellow-500">
                              {Array.from({ length: review.rating }, (_, index) => (
                                <span key={index}>â˜…</span>
                              ))}
                            </div>
                          </div>
                          <div className="flex shrink-0 gap-2">
                            <Button type="button" variant="outline" size="icon" className="h-8 w-8 bg-transparent" aria-label={`${review.visible === false ? "Show" : "Hide"} ${review.name}`} onClick={() => toggleReview(review)} disabled={saving !== null}>
                              {review.visible === false ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 bg-transparent"
                              aria-label={`Edit ${review.name}`}
                              onClick={() => setEditingReview(review)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon"
                              className="h-8 w-8"
                              aria-label={`Delete ${review.name}`}
                              onClick={() => requestDelete({ kind: "review", id: review.id, label: review.name })}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit skill dialog */}
      <Dialog open={editingSkill !== null} onOpenChange={(open) => !open && setEditingSkill(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit skill</DialogTitle>
            <DialogDescription>Update this skill&apos;s details.</DialogDescription>
          </DialogHeader>
          {editingSkill ? (
            <form
              className="grid gap-4 md:grid-cols-2"
              onSubmit={async (event) => {
                event.preventDefault()
                const formData = new FormData(event.currentTarget)
                const ok = await submitFormData({
                  endpoint: `/api/admin/skills/${editingSkill.id}`,
                  method: "PATCH",
                  formData,
                  mutation: "skill",
                  successMessage: "Skill updated successfully.",
                })
                if (ok) setEditingSkill(null)
              }}
            >
              <Field label="Skill name">
                <Input name="name" defaultValue={editingSkill.name} required />
              </Field>
              <Field label="Category">
                <Input name="category" defaultValue={editingSkill.category} required />
              </Field>
              <Field label="Description">
                <Textarea
                  name="description"
                  defaultValue={editingSkill.description}
                  className="md:col-span-2 min-h-[96px]"
                  required
                />
              </Field>
              <Field label="Icon key">
                <Input name="iconKey" defaultValue={editingSkill.iconKey} required />
              </Field>
              <Field label="Accent">
                <Input name="accent" defaultValue={editingSkill.accent} required />
              </Field>
              <Field label="Order">
                <Input name="orderIndex" type="number" defaultValue={editingSkill.orderIndex} />
              </Field>
              <DialogFooter className="md:col-span-2">
                <Button type="submit" disabled={saving === "skill"} className="rounded-full">
                  {saving === "skill" ? "Saving..." : "Save changes"}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      <ProjectFormDialog open={editingProject !== null} onOpenChange={(open) => !open && setEditingProject(null)} project={editingProject} saving={saving === "project"} submitFormData={submitFormData} />

      {/* Edit review dialog */}
      <Dialog open={editingReview !== null} onOpenChange={(open) => !open && setEditingReview(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit review</DialogTitle>
            <DialogDescription>Update this review&apos;s details.</DialogDescription>
          </DialogHeader>
          {editingReview ? (
            <form
              className="grid gap-4 md:grid-cols-2"
              onSubmit={async (event) => {
                event.preventDefault()
                const formData = new FormData(event.currentTarget)
                const ok = await submitFormData({
                  endpoint: `/api/admin/reviews/${editingReview.id}`,
                  method: "PATCH",
                  formData,
                  mutation: "review",
                  successMessage: "Review updated successfully.",
                })
                if (ok) setEditingReview(null)
              }}
            >
              <Field label="Reviewer name">
                <Input name="name" defaultValue={editingReview.name} required />
              </Field>
              <Field label="Role">
                <Input name="role" defaultValue={editingReview.role} required />
              </Field>
              <Field label="Content">
                <Textarea
                  name="content"
                  defaultValue={editingReview.content}
                  className="md:col-span-2 min-h-[96px]"
                  required
                />
              </Field>
              <Field label="Avatar URL">
                <Input name="avatarUrl" defaultValue={editingReview.avatarUrl} required />
              </Field>
              <Field label="Rating">
                <Input name="rating" type="number" min={1} max={5} defaultValue={editingReview.rating} />
              </Field>
              <Field label="Order">
                <Input name="orderIndex" type="number" defaultValue={editingReview.orderIndex} />
              </Field>
              <DialogFooter className="md:col-span-2">
                <Button type="submit" disabled={saving === "review"} className="rounded-full">
                  {saving === "review" ? "Saving..." : "Save changes"}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.kind}?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove &quot;{deleteTarget?.label}&quot; from your portfolio. This action cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700 focus:ring-red-600"
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault()
                void confirmDelete()
              }}
            >
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
