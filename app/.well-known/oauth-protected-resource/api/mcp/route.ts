import { NextResponse } from "next/server"
import { createProtectedResourceMetadata } from "@/lib/mcp-oauth"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    return NextResponse.json(createProtectedResourceMetadata(), {
      headers: { "Cache-Control": "public, max-age=300" },
    })
  } catch (error) {
    console.error("Unable to create MCP protected resource metadata", error)
    return NextResponse.json({ error: "OAuth is not configured." }, { status: 503 })
  }
}
