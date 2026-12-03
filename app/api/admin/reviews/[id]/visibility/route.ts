import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { isAdminAuthenticated } from "@/lib/auth"
import { updateReviewVisibility } from "@/lib/site-data"

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  if (!isAdminAuthenticated()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const numericId = Number(params.id)
  const body = await request.json().catch(() => null) as { visible?: boolean } | null
  if (!Number.isInteger(numericId) || typeof body?.visible !== "boolean") {
    return NextResponse.json({ error: "Invalid visibility setting" }, { status: 400 })
  }
  await updateReviewVisibility(numericId, body.visible)
  revalidatePath("/")
  revalidatePath("/admin")
  return NextResponse.json({ message: "Review visibility updated" })
}
