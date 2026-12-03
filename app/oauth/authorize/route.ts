import { NextResponse } from "next/server"
import { verifyAdminSessionToken } from "@/lib/auth"
import {
  createAuthorizationCode,
  createAuthorizationRequestToken,
  getMcpPublicOrigin,
  getMcpResourceUrl,
  getOAuthClient,
  isAllowedRedirectUri,
  readAuthorizationRequestToken,
} from "@/lib/mcp-oauth"

export const dynamic = "force-dynamic"

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]!)
}

function htmlResponse(html: string, status = 200, formActionOrigin?: string) {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline'; form-action 'self'${formActionOrigin ? ` ${formActionOrigin}` : ""}; base-uri 'none'; frame-ancestors 'none'`,
      "Referrer-Policy": "no-referrer",
    },
  })
}

function errorPage(message: string, status = 400) {
  return htmlResponse(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Portfolio authorization</title><body><h1>Unable to authorize</h1><p>${escapeHtml(message)}</p></body></html>`, status)
}

function loginRedirect(request: Request) {
  const returnTo = new URL(request.url)
  const login = new URL("/admin/login", returnTo.origin)
  login.searchParams.set("returnTo", `${returnTo.pathname}${returnTo.search}`)
  return NextResponse.redirect(login, 303)
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const clientId = url.searchParams.get("client_id") ?? ""
  const redirectUri = url.searchParams.get("redirect_uri") ?? ""
  const client = getOAuthClient(clientId)
  if (!client || !client.redirect_uris.includes(redirectUri) || !isAllowedRedirectUri(redirectUri)) {
    return errorPage("The OAuth client or redirect URL is not registered.")
  }
  if (url.searchParams.get("response_type") !== "code") {
    return errorPage("Only the authorization code flow is supported.")
  }
  const challenge = url.searchParams.get("code_challenge") ?? ""
  if (url.searchParams.get("code_challenge_method") !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) {
    return errorPage("A valid PKCE S256 challenge is required.")
  }
  const requestedResource = url.searchParams.get("resource")
  const resource = requestedResource || getMcpResourceUrl()
  if (resource !== getMcpResourceUrl()) return errorPage("The requested resource is not this MCP server.")
  const state = url.searchParams.get("state") ?? undefined
  if (state !== undefined && state.length > 1024) return errorPage("The OAuth state is too long.")
  const requestedScopes = (url.searchParams.get("scope") ?? "mcp:tools").split(/\s+/).filter(Boolean)
  if (requestedScopes.some((scope) => scope !== "mcp:tools")) {
    return errorPage("The requested OAuth scope is not supported.")
  }

  const token = createAuthorizationRequestToken({
    client_id: clientId,
    redirect_uri: redirectUri,
    code_challenge: challenge,
    state,
    resource,
    scopes: ["mcp:tools"],
  })

  const cookie = request.headers.get("cookie") ?? ""
  const session = cookie.match(/(?:^|;\s*)portfolio_admin_session=([^;]+)/)?.[1]
  if (!verifyAdminSessionToken(session ? decodeURIComponent(session) : null)) {
    return loginRedirect(request)
  }

  const redirectOrigin = new URL(redirectUri).origin
  const authorizationEndpoint = new URL("/oauth/authorize", getMcpPublicOrigin()).href
  const publicOrigin = new URL(authorizationEndpoint).origin
  return htmlResponse(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Authorize portfolio management</title><body style="font:16px system-ui;max-width:560px;margin:12vh auto;padding:24px;color:#eee;background:#111"><h1>Authorize ${escapeHtml(client.client_name || "ChatGPT")}</h1><p>OAuth client redirect destination: <strong>${escapeHtml(redirectOrigin)}</strong></p><p>This connection can read and make changes to your portfolio, including deleting content and changing what is published. Only approve if you initiated this connection and trust the client and redirect destination above.</p><form method="post" action="${escapeHtml(authorizationEndpoint)}"><input type="hidden" name="request_token" value="${escapeHtml(token)}"><button name="consent" value="approve" style="padding:12px 20px">Authorize portfolio access</button></form><p><a href="/admin" style="color:#aaa">Cancel</a></p></body></html>`, 200, publicOrigin)
}

export async function POST(request: Request) {
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return errorPage("The authorization request could not be read.")
  }

  const requestToken = String(form.get("request_token") ?? "")
  const authorization = readAuthorizationRequestToken(requestToken)
  if (!authorization) return errorPage("The authorization request expired or is invalid.")

  const cookie = request.headers.get("cookie") ?? ""
  const session = cookie.match(/(?:^|;\s*)portfolio_admin_session=([^;]+)/)?.[1]
  if (!verifyAdminSessionToken(session ? decodeURIComponent(session) : null)) {
    return errorPage("Your admin session expired. Restart the OAuth connection from ChatGPT.", 401)
  }
  if (form.get("consent") !== "approve") return errorPage("Authorization was not approved.", 403)

  const code = createAuthorizationCode(authorization)
  const callback = new URL(authorization.redirect_uri)
  callback.searchParams.set("code", code)
  if (authorization.state !== undefined) callback.searchParams.set("state", authorization.state)
  return NextResponse.redirect(callback, 303)
}
