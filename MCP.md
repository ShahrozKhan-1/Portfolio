# Portfolio MCP Integration

The portfolio exposes a stateless Streamable HTTP MCP endpoint at `/api/mcp` and an OAuth 2.1 authorization-code flow with PKCE.

## ChatGPT connection

In ChatGPT's custom MCP server settings, use:

- **Name:** Portfolio Manager
- **Description:** Read and manage portfolio profile, projects, skills, testimonials, and visibility.
- **Server URL:** `https://shahrozkhan.vercel.app/api/mcp`
- **Authentication:** OAuth
- **OAuth client setup:** Dynamic Client Registration (DCR)

Do not select no authentication. ChatGPT discovers the authorization, token, and dynamic client registration endpoints from OAuth metadata.

## OAuth setup

The authorization service reuses the existing admin sign-in and session cookie. The admin must sign in and explicitly approve ChatGPT's requested portfolio access. Access tokens expire after one hour. If the registered client requests the refresh-token grant, refresh tokens expire after 30 days and rotate on use. Tokens are bound to the MCP resource and client, and require `mcp:tools`.

Configure these Vercel environment variables:

- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`
- `ADMIN_SESSION_SECRET` (at least 32 characters)
- `BLOB_READ_WRITE_TOKEN` (required in production for atomic, one-time authorization-code redemption)
- `MCP_PUBLIC_URL` (optional; defaults to `https://shahrozkhan.vercel.app`; configure an origin only, without a path)

Redeploy after configuring environment variables. `MCP_API_TOKEN` is no longer used and can be removed.

The OAuth metadata endpoints are:

- `/.well-known/oauth-authorization-server`
- `/.well-known/oauth-protected-resource/api/mcp`
- `/oauth/register`
- `/oauth/authorize`
- `/oauth/token`

## Available tools

- `portfolio_read`: read complete portfolio data and visibility states.
- `profile_update`: partially update profile fields.
- `skill_create`, `skill_update`, `skill_delete`, `skill_set_visibility`: manage skills.
- `project_create`, `project_update`, `project_delete`, `project_set_visibility`: manage complete project case studies.
- `review_create`, `review_update`, `review_delete`, `review_set_visibility`: manage testimonials.
- `section_set_visibility`: hide or show profile/about, skills, projects, or reviews sections.
- `media_upload`: upload an allowed image supplied as a base64 data URL to existing Cloudinary storage.
- `portfolio_audit`: report supported and unsupported resource coverage.

Delete tools require `confirmed: true`. Every MCP request requires a valid OAuth access token; the token is issued only after admin authentication and explicit consent.

## Current limitations

- Navigation, footer, and SEO metadata are source-code configuration and have no existing data model or admin-management operations.
- The contact form sends email through Resend; it does not store enquiry records.
- Individual skill and testimonial visibility is persisted to the same portfolio data and synchronized with the public site and admin panel.
- No Cloudinary asset deletion endpoint exists.
