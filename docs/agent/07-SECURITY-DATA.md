# Security and data

- `middleware.ts` is not authorization. Check permission and ownership in every page, action and handler.
- Restrict complaint data in the query (`complaintScopeFilter`, `complaintRole`).
- Student duplicate checks never reveal the other agency. Rate limit them.
- Files only through `/api/files`; never public bucket URLs for private documents.
- Validate type, size and content on the server. The request body limit covers all files together.
- No `dangerouslySetInnerHTML` except escaped JSON-LD.
- Audit logs hold who and when, not passport numbers, ballot choices or allegations.
- Rate limit public forms and lookups. Keep responses non-enumerating.
- Payment instructions come from settings; if unset, block payment and submission.
- Secrets only in environment variables.
