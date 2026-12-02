import { NextRequest, NextResponse } from "next/server"
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js"
import { createPortfolioMcpServer } from "@/lib/mcp"
import { getMcpPublicOrigin, verifyMcpAccessToken } from "@/lib/mcp-oauth"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function unauthorized(request: NextRequest) {
  const authorization = request.headers.get("authorization")
  const invalidToken = authorization?.startsWith("Bearer ")
  const resourceMetadata = new URL("/.well-known/oauth-protected-resource/api/mcp", getMcpPublicOrigin())
  const challenge = `Bearer resource_metadata="${resourceMetadata.href}", scope="mcp:tools"${invalidToken ? ', error="invalid_token"' : ""}`
  return NextResponse.json(
    { error: "Unauthorized" },
    { status: 401, headers: { "WWW-Authenticate": challenge, "Cache-Control": "no-store" } },
  )
}

export async function POST(request: NextRequest) {
  const match = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") ?? "")
  try {
    if (!match || !verifyMcpAccessToken(match[1])) return unauthorized(request)
  } catch (error) {
    console.error("Unable to validate MCP OAuth access token", error)
    return NextResponse.json({ error: "MCP OAuth is not configured." }, { status: 503 })
  }
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })
  const server = createPortfolioMcpServer()
  await server.connect(transport)
  return transport.handleRequest(request)
}

export async function GET(request: NextRequest) {
  const match = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") ?? "")
  try {
    if (!match || !verifyMcpAccessToken(match[1])) return unauthorized(request)
  } catch (error) {
    console.error("Unable to validate MCP OAuth access token", error)
    return NextResponse.json({ error: "MCP OAuth is not configured." }, { status: 503 })
  }
  return NextResponse.json({ error: "Use POST for stateless MCP JSON-RPC requests." }, { status: 405 })
}

export async function DELETE(request: NextRequest) {
  const match = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") ?? "")
  try {
    if (!match || !verifyMcpAccessToken(match[1])) return unauthorized(request)
  } catch (error) {
    console.error("Unable to validate MCP OAuth access token", error)
    return NextResponse.json({ error: "MCP OAuth is not configured." }, { status: 503 })
  }
  return new NextResponse(null, { status: 204 })
}
