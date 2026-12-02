# Portfolio MCP Integration

The portfolio exposes a stateless Streamable HTTP MCP endpoint at `/api/mcp`.

## Authentication

Set `MCP_API_TOKEN` to a high-entropy secret and redeploy. Send it on every request:

```http
Authorization: Bearer <MCP_API_TOKEN>
Content-Type: application/json
```

The token is separate from the existing admin username/password and session cookie. The MCP endpoint does not read or expose credentials.

## ChatGPT connection

In ChatGPT MCP connector settings, use the deployed HTTPS URL:

```text
https://shahrozkhan.vercel.app/api/mcp
```

Configure bearer authentication with the value of `MCP_API_TOKEN`.

## Available tools

- `portfolio_read`: read complete portfolio data and visibility states.
- `profile_update`: partially update profile fields.
- `skill_create`, `skill_update`, `skill_delete`, `skill_set_visibility`: manage skills.
- `project_create`, `project_update`, `project_delete`, `project_set_visibility`: manage complete project case studies.
- `review_create`, `review_update`, `review_delete`, `review_set_visibility`: manage testimonials.
- `section_set_visibility`: hide or show profile/about, skills, projects, or reviews sections.
- `media_upload`: upload an allowed image supplied as a base64 data URL to existing Cloudinary storage.
- `portfolio_audit`: report supported and unsupported resource coverage.

Delete tools require `confirmed: true`. Destructive operations are not available without the MCP bearer token.

## Current limitations

- Navigation, footer, and SEO metadata are source-code configuration and have no existing data model or admin-management operations.
- The contact form sends email through Resend; it does not store enquiry records.
- Individual skill and testimonial visibility is persisted to the same portfolio data and synchronized with the public site and admin panel.
- No Cloudinary asset deletion endpoint exists.
