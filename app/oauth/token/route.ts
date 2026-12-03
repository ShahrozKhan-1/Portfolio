import { NextResponse } from "next/server"
import {
  OAuthTokenAlreadyUsedError,
  createAccessToken,
  createRefreshToken,
  getMcpResourceUrl,
  getOAuthClient,
  readAuthorizationCode,
  readRefreshToken,
  redeemAuthorizationCode,
  redeemRefreshToken,
  verifyCodeVerifier,
} from "@/lib/mcp-oauth"

export const dynamic = "force-dynamic"

function tokenError(error: string, status = 400) {
  return NextResponse.json({ error }, {
    status,
    headers: { "Cache-Control": "no-store", Pragma: "no-cache" },
  })
}

function tokenResponse(clientId: string, scopes: string[], allowRefresh: boolean) {
  const accessToken = createAccessToken(clientId, scopes)
  return NextResponse.json({
    access_token: accessToken.accessToken,
    token_type: "Bearer",
    expires_in: accessToken.expiresIn,
    scope: scopes.join(" "),
    ...(allowRefresh ? { refresh_token: createRefreshToken(clientId, scopes) } : {}),
  }, {
    headers: { "Cache-Control": "no-store", Pragma: "no-cache" },
  })
}

export async function POST(request: Request) {
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return tokenError("invalid_request")
  }

  const grantType = String(form.get("grant_type") ?? "")
  const clientId = String(form.get("client_id") ?? "")
  if (grantType !== "authorization_code" && grantType !== "refresh_token") {
    return tokenError("unsupported_grant_type")
  }
  if (!clientId || form.has("client_secret")) return tokenError("invalid_client", 401)

  const client = getOAuthClient(clientId)
  if (!client) return tokenError("invalid_client", 401)

  if (grantType === "refresh_token") {
    if (!client.grant_types.includes("refresh_token")) return tokenError("unsupported_grant_type")
    const refresh = readRefreshToken(String(form.get("refresh_token") ?? ""))
    if (!refresh || refresh.client_id !== clientId) return tokenError("invalid_grant")
    const requestedScopes = form.has("scope")
      ? String(form.get("scope")).split(/\s+/).filter(Boolean)
      : refresh.scope
    if (
      !requestedScopes.includes("mcp:tools") ||
      requestedScopes.some((scope) => !refresh.scope.includes(scope))
    ) return tokenError("invalid_scope")
    const resource = form.get("resource")
    if (resource !== null && resource !== refresh.aud) return tokenError("invalid_target")
    try {
      await redeemRefreshToken(refresh.jti)
      return tokenResponse(clientId, requestedScopes, true)
    } catch (error) {
      if (error instanceof OAuthTokenAlreadyUsedError) return tokenError("invalid_grant")
      console.error("MCP OAuth refresh token redemption failed", error)
      return tokenError("server_error", 503)
    }
  }

  if (!client.grant_types.includes("authorization_code")) return tokenError("unsupported_grant_type")
  const code = readAuthorizationCode(String(form.get("code") ?? ""))
  const redirectUri = String(form.get("redirect_uri") ?? "")
  const verifier = String(form.get("code_verifier") ?? "")
  if (
    !code ||
    code.client_id !== clientId ||
    code.redirect_uri !== redirectUri ||
    !client.redirect_uris.includes(redirectUri) ||
    !verifyCodeVerifier(verifier, code.code_challenge)
  ) {
    return tokenError("invalid_grant")
  }

  const resource = form.get("resource")
  if ((resource !== null && resource !== code.resource) || code.resource !== getMcpResourceUrl()) {
    return tokenError("invalid_target")
  }

  try {
    await redeemAuthorizationCode(code.jti)
    return tokenResponse(clientId, code.scopes, client.grant_types.includes("refresh_token"))
  } catch (error) {
    if (error instanceof OAuthTokenAlreadyUsedError) return tokenError("invalid_grant")
    console.error("MCP OAuth authorization code redemption failed", error)
    return tokenError("server_error", 503)
  }
}
