import { NextResponse } from "next/server"
import {
  createAdminSessionToken,
  getAdminCookieName,
  getAdminCookieOptions,
  getAuthCredentials,
} from "@/lib/auth"

export async function POST(request: Request) {
  const credentials = getAuthCredentials()
  if (!credentials.username || !credentials.password || !credentials.secret) {
    return NextResponse.redirect(new URL("/admin/login?error=1", request.url), 303)
  }

  const formData = await request.formData()
  const username = String(formData.get("username") ?? "").trim()
  const password = String(formData.get("password") ?? "").trim()
  const returnTo = String(formData.get("returnTo") ?? "")

  if (username !== credentials.username || password !== credentials.password) {
    const login = new URL("/admin/login", request.url)
    login.searchParams.set("error", "1")
    if (returnTo.startsWith("/") && !returnTo.startsWith("//") && !returnTo.includes("\\")) {
      login.searchParams.set("returnTo", returnTo)
    }
    return NextResponse.redirect(login, 303)
  }

  let destination = new URL("/admin", request.url)
  if (returnTo.startsWith("/") && !returnTo.startsWith("//") && !returnTo.includes("\\")) {
    const candidate = new URL(returnTo, request.url)
    if (candidate.origin === new URL(request.url).origin) destination = candidate
  }
  const response = NextResponse.redirect(destination, 303)
  response.cookies.set(getAdminCookieName(), createAdminSessionToken(), getAdminCookieOptions())
  return response
}
