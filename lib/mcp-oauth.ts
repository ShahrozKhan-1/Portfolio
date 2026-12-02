import "server-only"

import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "crypto"
import { BlobPreconditionFailedError, put } from "@vercel/blob"
import { getAuthCredentials } from "@/lib/auth"
import { SITE_URL } from "@/lib/seo"

const ACCESS_TOKEN_TTL_SECONDS = 60 * 60
const AUTHORIZATION_CODE_TTL_SECONDS = 5 * 60
const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60
const CODE_VERIFIER_PATTERN = /^[A-Za-z0-9._~-]{43,128}$/
const REDEEMED_CODES_PREFIX = "portfolio/oauth/redeemed/"

const locallyRedeemedCodes = new Set<string>()

export class OAuthTokenAlreadyUsedError extends Error {}

export type OAuthClient = {
  client_id: string
  client_id_issued_at: number
  client_name?: string
  redirect_uris: string[]
  grant_types: ("authorization_code" | "refresh_token")[]
  response_types: ["code"]
  token_endpoint_auth_method: "none"
}

export type AuthorizationRequest = {
  client_id: string
  redirect_uri: string
  code_challenge: string
  state?: string
  resource: string
  scopes: string[]
}

type AuthorizationCode = AuthorizationRequest & {
  jti: string
  exp: number
}

type AccessTokenClaims = {
  sub: string
  client_id: string
  scope: string[]
  aud: string
  iat: number
  exp: number
  jti: string
  auth_version: string
}

type RefreshTokenClaims = {
  client_id: string
  scope: string[]
  aud: string
  sub: string
  iat: number
  exp: number
  jti: string
  auth_version: string
}

function getSigningSecret() {
  const { secret } = getAuthCredentials()
  if (!secret || secret.length < 32) {
    throw new Error("Admin session secret must be configured with at least 32 characters for MCP OAuth.")
  }
  return createHmac("sha256", secret).update("portfolio-mcp-oauth-v1").digest()
}

function mac(value: string) {
  return createHmac("sha256", getSigningSecret()).update(value).digest("base64url")
}

function encodeSigned<T>(kind: string, value: T) {
  const payload = Buffer.from(JSON.stringify(value)).toString("base64url")
  const signedValue = `${kind}.${payload}`
  return `${signedValue}.${mac(signedValue)}`
}

function decodeSigned<T>(kind: string, value: string): T | null {
  const parts = value.split(".")
  if (parts.length !== 3 || parts[0] !== kind) return null
  const signedValue = `${parts[0]}.${parts[1]}`
  const expected = Buffer.from(mac(signedValue))
  const actual = Buffer.from(parts[2])
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null

  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as T
  } catch {
    return null
  }
}

export function getMcpPublicOrigin() {
  const configured = process.env.MCP_PUBLIC_URL?.trim() || SITE_URL
  const url = new URL(configured)
  if (url.pathname !== "/" || url.search || url.hash || url.username || url.password) {
    throw new Error("MCP_PUBLIC_URL must be an origin without a path, query, or fragment.")
  }
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new Error("MCP_PUBLIC_URL must use HTTPS in production.")
  }
  return url.origin
}

export function getMcpResourceUrl() {
  return new URL("/api/mcp", getMcpPublicOrigin()).href
}

export function createOAuthClient(metadata: {
  client_name?: string
  redirect_uris: string[]
  grant_types: ("authorization_code" | "refresh_token")[]
}): OAuthClient {
  const issuedAt = Math.floor(Date.now() / 1000)
  const client = {
    client_id_issued_at: issuedAt,
    client_name: metadata.client_name,
    redirect_uris: metadata.redirect_uris,
    grant_types: metadata.grant_types,
    response_types: ["code"] as ["code"],
    token_endpoint_auth_method: "none" as const,
  }
  return { ...client, client_id: encodeSigned("client", client) }
}

export function getOAuthClient(clientId: string): OAuthClient | null {
  const client = decodeSigned<Omit<OAuthClient, "client_id">>("client", clientId)
  if (
    !client ||
    !Array.isArray(client.redirect_uris) ||
    client.token_endpoint_auth_method !== "none" ||
    !client.grant_types?.includes("authorization_code") ||
    client.grant_types.some((grant) => grant !== "authorization_code" && grant !== "refresh_token") ||
    !client.response_types?.includes("code")
  ) return null
  return { ...client, client_id: clientId }
}

export function isAllowedRedirectUri(uri: string) {
  try {
    const url = new URL(uri)
    if (url.username || url.password || url.hash) return false
    if (url.protocol === "https:") return true
    return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  } catch {
    return false
  }
}

export function createAuthorizationRequestToken(request: AuthorizationRequest) {
  return encodeSigned("request", {
    ...request,
    exp: Math.floor(Date.now() / 1000) + 10 * 60,
    nonce: randomBytes(16).toString("base64url"),
  })
}

export function readAuthorizationRequestToken(value: string) {
  const request = decodeSigned<AuthorizationRequest & { exp: number; nonce: string }>("request", value)
  if (!request || request.exp <= Math.floor(Date.now() / 1000)) return null
  const client = getOAuthClient(request.client_id)
  if (!client || !client.redirect_uris.includes(request.redirect_uri)) return null
  return request
}

export function createAuthorizationCode(request: AuthorizationRequest) {
  return encodeSigned("code", {
    ...request,
    jti: randomUUID(),
    exp: Math.floor(Date.now() / 1000) + AUTHORIZATION_CODE_TTL_SECONDS,
  })
}

export function readAuthorizationCode(value: string) {
  const code = decodeSigned<AuthorizationCode>("code", value)
  if (!code || code.exp <= Math.floor(Date.now() / 1000)) return null
  return code
}

export function verifyCodeVerifier(verifier: string, challenge: string) {
  if (!CODE_VERIFIER_PATTERN.test(verifier)) return false
  const actual = createHash("sha256").update(verifier).digest("base64url")
  const expectedBuffer = Buffer.from(challenge)
  const actualBuffer = Buffer.from(actual)
  return expectedBuffer.length === actualBuffer.length && timingSafeEqual(expectedBuffer, actualBuffer)
}

export async function redeemAuthorizationCode(jti: string) {
  return redeemOneTimeToken("authorization-code", jti, 1)
}

export async function redeemRefreshToken(jti: string) {
  return redeemOneTimeToken("refresh-token", jti, 30)
}

async function redeemOneTimeToken(kind: string, jti: string, ttlDays: number) {
  const marker = `${kind}/${jti}`
  if (process.env.VERCEL) {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      throw new Error("Connect Vercel Blob before enabling MCP OAuth.")
    }
    try {
      await put(`${REDEEMED_CODES_PREFIX}${marker}`, "redeemed", {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: "text/plain",
        ttlDays,
      })
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError) {
        throw new OAuthTokenAlreadyUsedError("OAuth token has already been used.")
      }
      throw error
    }
    return
  }

  if (locallyRedeemedCodes.has(marker)) {
    throw new OAuthTokenAlreadyUsedError("OAuth token has already been used.")
  }
  locallyRedeemedCodes.add(marker)
}

function getAdminAuthVersion(password: string) {
  return createHmac("sha256", getSigningSecret()).update(`admin-password:${password}`).digest("base64url")
}

export function createAccessToken(clientId: string, scopes: string[]) {
  const now = Math.floor(Date.now() / 1000)
  const credentials = getAuthCredentials()
  if (!credentials.username || !credentials.password) throw new Error("Admin authentication is not configured.")
  const claims: AccessTokenClaims = {
    sub: credentials.username,
    client_id: clientId,
    scope: scopes,
    aud: getMcpResourceUrl(),
    iat: now,
    exp: now + ACCESS_TOKEN_TTL_SECONDS,
    jti: randomUUID(),
    auth_version: getAdminAuthVersion(credentials.password),
  }
  return { accessToken: encodeSigned("access", claims), expiresIn: ACCESS_TOKEN_TTL_SECONDS }
}

export function createRefreshToken(clientId: string, scopes: string[]) {
  const now = Math.floor(Date.now() / 1000)
  const credentials = getAuthCredentials()
  if (!credentials.username || !credentials.password) throw new Error("Admin authentication is not configured.")
  const claims: RefreshTokenClaims = {
    client_id: clientId,
    scope: scopes,
    aud: getMcpResourceUrl(),
    sub: credentials.username,
    iat: now,
    exp: now + REFRESH_TOKEN_TTL_SECONDS,
    jti: randomUUID(),
    auth_version: getAdminAuthVersion(credentials.password),
  }
  return encodeSigned("refresh", claims)
}

export function readRefreshToken(value: string) {
  const token = decodeSigned<RefreshTokenClaims>("refresh", value)
  const credentials = getAuthCredentials()
  if (
    !token ||
    token.exp <= Math.floor(Date.now() / 1000) ||
    token.aud !== getMcpResourceUrl() ||
    token.sub !== credentials.username ||
    !credentials.password ||
    token.auth_version !== getAdminAuthVersion(credentials.password)
  ) return null
  return token
}

export function verifyMcpAccessToken(value: string) {
  const token = decodeSigned<AccessTokenClaims>("access", value)
  const credentials = getAuthCredentials()
  if (
    !token ||
    token.exp <= Math.floor(Date.now() / 1000) ||
    token.aud !== getMcpResourceUrl() ||
    !token.scope.includes("mcp:tools") ||
    token.sub !== credentials.username ||
    !credentials.password ||
    token.auth_version !== getAdminAuthVersion(credentials.password)
  ) return null
  return token
}

export function createOAuthMetadata() {
  const origin = getMcpPublicOrigin()
  return {
    issuer: origin,
    authorization_endpoint: new URL("/oauth/authorize", origin).href,
    token_endpoint: new URL("/oauth/token", origin).href,
    registration_endpoint: new URL("/oauth/register", origin).href,
    scopes_supported: ["mcp:tools"],
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    token_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"],
  }
}

export function createProtectedResourceMetadata() {
  return {
    resource: getMcpResourceUrl(),
    authorization_servers: [getMcpPublicOrigin()],
    scopes_supported: ["mcp:tools"],
    bearer_methods_supported: ["header"],
    resource_name: "Portfolio management",
  }
}
