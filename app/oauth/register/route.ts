import { NextResponse } from "next/server"
import { createOAuthClient, isAllowedRedirectUri } from "@/lib/mcp-oauth"

export const dynamic = "force-dynamic"

const MAX_REGISTRATION_BYTES = 16 * 1024

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0)
  if (contentLength > MAX_REGISTRATION_BYTES) {
    return NextResponse.json({ error: "invalid_client_metadata" }, { status: 413 })
  }

  let metadata: Record<string, unknown>
  try {
    const body = await request.text()
    if (Buffer.byteLength(body, "utf8") > MAX_REGISTRATION_BYTES) {
      return NextResponse.json({ error: "invalid_client_metadata" }, { status: 413 })
    }
    metadata = JSON.parse(body) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "invalid_client_metadata" }, { status: 400 })
  }

  const redirectUris = metadata.redirect_uris
  if (
    !Array.isArray(redirectUris) ||
    redirectUris.length < 1 ||
    redirectUris.length > 10 ||
    !redirectUris.every((uri): uri is string => typeof uri === "string" && uri.length <= 2048 && isAllowedRedirectUri(uri))
  ) {
    return NextResponse.json({ error: "invalid_redirect_uri" }, { status: 400 })
  }

  const grantTypes = metadata.grant_types
  const responseTypes = metadata.response_types
  const validGrantTypes = grantTypes === undefined ||
    (Array.isArray(grantTypes) &&
      grantTypes.length >= 1 &&
      grantTypes.length <= 2 &&
      grantTypes.includes("authorization_code") &&
      grantTypes.every((grant) => grant === "authorization_code" || grant === "refresh_token") &&
      new Set(grantTypes).size === grantTypes.length)
  if (
    !validGrantTypes ||
    (responseTypes !== undefined && (!Array.isArray(responseTypes) || responseTypes.length !== 1 || responseTypes[0] !== "code")) ||
    (metadata.token_endpoint_auth_method !== undefined && metadata.token_endpoint_auth_method !== "none") ||
    (metadata.client_name !== undefined && (typeof metadata.client_name !== "string" || metadata.client_name.length > 100))
  ) {
    return NextResponse.json({ error: "invalid_client_metadata" }, { status: 400 })
  }

  try {
    const client = createOAuthClient({
      client_name: typeof metadata.client_name === "string" ? metadata.client_name : undefined,
      redirect_uris: redirectUris,
      grant_types: Array.isArray(grantTypes)
        ? grantTypes as ("authorization_code" | "refresh_token")[]
        : ["authorization_code"],
    })
    if (client.client_id.length > 4096) {
      return NextResponse.json({ error: "invalid_client_metadata" }, { status: 400 })
    }
    return NextResponse.json(client, { status: 201, headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("Unable to register MCP OAuth client", error)
    return NextResponse.json({ error: "server_error" }, { status: 503 })
  }
}
