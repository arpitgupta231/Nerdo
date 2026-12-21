# Security and release checks

- Use HTTPS, trusted proxy host forwarding and an exact Auth redirect allowlist. Keep production separate from previews. Configure SMTP, password policy, signup abuse protection and provider rate limits. Add edge throttling for account writes before launch.
- Web sessions use HTTP-only SameSite=Lax cookies with Secure in production. Reject cross-origin browser writes and require JSON for data. Preserve Authorization through trusted proxies. Never cache personalized pages or responses carrying Set-Cookie.
- The server verifies identity with Auth. RLS protects direct Data API access. Keep anonymous sign-ins disabled. Handle availability is observable. No public profile directory exists.
- Do not log credentials, cookies, bearer headers, raw request bodies or provider errors. Rotate compromised secrets at the provider and invalidate affected sessions. Review audit logs. Access tokens may remain valid until expiry.
- Before release, verify email delivery, session renewal, logout, two-account isolation, storage restrictions and backup restoration. Recheck grants and run Supabase security advisors after migrations. Document data retention and account removal procedures before accepting real users.
