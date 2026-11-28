---
name: backend-security
description: Secure backend APIs, document workflows, Supabase access, and private storage.
---
# Backend Security
- Keep secrets exclusively on the backend.
- Never expose Supabase service-role keys or AI keys to the browser.
- Validate all request input and uploaded file metadata on the server.
- Verify ownership before every record read, update, or delete.
- Do not trust user IDs supplied by the frontend.
- Use private storage for real documents; public demo uses synthetic content only.
- Use safe file names, size limits, rate limits, and secure headers.
- Avoid logging private document text or credentials.
- Treat AI extraction as unverified until the user confirms it.
