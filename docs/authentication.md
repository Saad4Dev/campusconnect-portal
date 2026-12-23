# CampusConnect authentication

CampusConnect uses its own Supabase project (`xsnhwtasvujjqwzytcso`). Authentication emails use its existing Brevo SMTP sender. No other application's configuration is required or changed.

## Audit findings and corrections

- Registration requests that required confirmation were previously thrown as frontend errors, despite a successful Supabase response. They now open a confirmation screen.
- Password recovery added a callback query that was absent from the allowlist. Signup, resend, recovery and invitations now use the same explicit callback.
- Callback flags previously displayed verification success without validating an identity. Every callback now verifies its one-time token or validates and rotates a legacy provider session through the API.
- No resend-confirmation workflow existed. The new workflow includes clear provider errors and a retry cooldown.
- Transient profile lookup failures previously erased saved sessions. Only invalid/expired sessions now clear authentication; temporary provider failures remain retryable.
- Registration now enforces the hosted 12-character password policy. Login accepts existing credentials without imposing new-registration requirements.
- Delayed refresh responses cannot restore a signed-out session. Cross-tab account changes synchronize locally.
- Real account email callbacks bypass the guest-preview adapter.

SMTP authentication and an independently received verification email confirmed that the existing credentials worked during the audit. Credentials were preserved. An accepted email request does not guarantee delivery to an inbox: the UI says the request was accepted, and returns an error when Supabase rejects it. Unknown/duplicate email responses avoid account enumeration.

## Email templates and scanner safety

Templates are versioned in `supabase/templates/`. They use CampusConnect branding, dedicated subjects, a single primary action and concise expiry instructions. Links open the application; an explicit user action submits the one-time token. Merely visiting a link does not consume it, including automated email scanning.

To apply the versioned templates and callback allowlist, securely provide `SUPABASE_ACCESS_TOKEN` and run `node scripts/configure-auth-emails.mjs`. This script targets only the CampusConnect project and deliberately does not set SMTP passwords. Deploy the callback handler before applying templates.

## Runtime secrets and access

Server-only `SUPABASE_SERVICE_ROLE_KEY` is required for administrator invitations. It must never have a `VITE_` prefix or be included in client code. The API validates the caller's session and administrator profile before using that credential. Privileged invitation roles pass through the existing audited `assign_role` function. Public registrations remain students, irrespective of metadata or submitted roles.

Existing accounts, database relationships, RLS policies and role guards are retained. Guest preview remains local and separate from authenticated accounts.

## Verification

`npm run build`, `npm run lint`, and the Playwright authentication suites check layout, keyboard access, validation, password visibility, provider failures, resend throttling and invalid callbacks. Screenshots cover 320, 399, 768 and 1440-pixel widths in both themes. Real-account API tests additionally exercise all roles, refresh, logout/revocation and invitation authorization. Production email verification must use independently delivered messages, rather than generated admin links.

The current free-tier configuration limits email sends to 10 per hour, with at least 60 seconds between repeated sends. Campus administrators can inspect their Supabase Auth and Brevo transaction logs when a provider rejects a request. Delivery to every mail provider, inbox placement and uninterrupted third-party availability cannot be guaranteed by the application.
