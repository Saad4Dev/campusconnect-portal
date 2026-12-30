# Backend availability monitoring

## What runs

`.github/workflows/backend-health.yml` checks production every eight hours at **00:23, 08:23 and 16:23 UTC**. It also supports **Actions → CampusConnect backend health → Run workflow**. The repository is public; the workflow uses standard GitHub-hosted `windows-latest` runners with no paid service, external monitor or personal access token. It installs no npm dependencies. These dependency-free Node.js HTTP requests are cross-platform; no Docker or elevated privileges are used. The standard Windows runner is free for this public repository. Linux runner pools remained unassigned during verification, so the existing workflow uses the alternative standard GitHub-hosted pool. Normal operation makes three monitoring requests per day, plus low-frequency checks while visitors use the application. A failure retries twice with five-second pauses; every request and workflow has a timeout.

`GET https://campusconnect-portal-mu.vercel.app/api/health` returns:

- API availability and a fresh response timestamp;
- a real PostgreSQL query executed through Supabase's REST API, including a database-generated timestamp and an application-schema check;
- Supabase Auth's health response.

All checks must pass for HTTP 200. Missing configuration, stale SQL results, unreachable services, missing schema or invalid responses return HTTP 503. Responses are not cached. Credentials, provider errors, user information and campus records are never returned.

The migration `supabase/migrations/202612300001_backend_health.sql` adds a small, read-only, security-invoker function. Anonymous callers can execute this one probe, which returns only booleans and a timestamp. Existing RLS, account roles and campus data are unchanged. GitHub does not receive a Supabase password, management token or service-role key. It calls the production endpoint, so broken Vercel configuration or API routing is detected too.

## Failure notifications

After three failed attempts, the Actions run fails and its notification step opens a GitHub incident assigned to **Saad4Dev**, with an explicit mention and a link to the run. Repeat failures reuse the open incident, avoiding alert spam. The next healthy check posts a recovery comment and closes bot-created monitoring incidents. An inability to post the notification also fails the workflow rather than silently claiming success.

The workflow's `issues: write` permission is scoped to the job; checkout credentials are not persisted. The notification script is restricted to `Saad4Dev/campusconnect-portal` and only closes issues bearing its own marker and created by `github-actions[bot]`. It does not read or modify other projects.

GitHub's native failed-workflow and assigned-issue notifications supplement the incident. Email/push delivery follows the account's existing GitHub notification preferences; this workflow does not change personal notification settings or claim external email delivery. See [GitHub workflow notifications](https://docs.github.com/en/actions/concepts/workflows-and-actions/notifications-for-workflow-runs).

For a safe end-to-end test, manually run with **notification_drill=true**. This checks the real backend, then intentionally marks the monitor failed and creates a clearly labelled drill issue. It does not break production. Run again with the default input to verify recovery and close the drill. Do not repeatedly run notification drills on a healthy system.

## Outage behaviour

The guest preview uses local sample records and local persistence, independently of the backend. An outage banner explains when live account or database services are unavailable and offers a bounded retry. Preview stays accessible; existing real sessions and campus records are not erased or replaced by sample records. Backend/network errors have concise recovery messages. The browser checks on entry, then at most every five minutes while visible, with an eight-second deadline; hidden tabs do not poll. Returning to a visible tab can recheck after at least 30 seconds.

## Project recovery and provider limits

At implementation time, the authorized Supabase Management API reported the existing CampusConnect project (`xsnhwtasvujjqwzytcso`) as **ACTIVE_HEALTHY**. A restore was therefore unnecessary. The new SQL probe and Auth check also succeeded against that same project. No project, account, subscription or infrastructure was replaced.

If Supabase pauses it again, use **Restore** on the existing project's dashboard. Monitoring reports that outage; it deliberately has no powerful Management API credential and does not automatically restore, upgrade, recreate or mutate a paused project. Restoration remains subject to Supabase's free-tier availability and retention policy. These are genuine low-volume availability checks, not synthetic campus transactions or a promise that the provider will never pause the project. See [Supabase project pausing](https://supabase.com/docs/guides/platform/free-project-pausing).

GitHub can delay scheduled jobs, and **public-repository schedules are automatically disabled after 60 days without repository activity**. Actions notifications and incident issues cannot monitor their own scheduler while it is disabled. Re-enable the workflow in Actions if that occurs. No artificial commits or paid scheduler are used to evade that policy. This native limitation means perpetual, maintenance-free scheduling cannot be guaranteed with GitHub Actions alone. See [GitHub schedule limitations](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

### Re-enable a workflow disabled by GitHub inactivity

In the repository, open **Actions → CampusConnect backend health → Enable workflow**, then run the normal health check. The equivalent commands, using the existing authorized Saad4Dev account, are:

```sh
gh workflow enable backend-health.yml --repo Saad4Dev/campusconnect-portal
gh workflow run backend-health.yml --repo Saad4Dev/campusconnect-portal --ref main -f notification_drill=false
```

Confirm the hosted run finishes successfully. An enabled schedule or a queued job is not evidence that the monitor has executed. No synthetic commits or paid service are required to re-enable it.

## Verification

- `node --test scripts/tests/backend-monitor.test.mjs`: fresh/stale/incomplete results, API/Auth/DB failures, retry bounds, intentional drills, incident creation, deduplication, recovery and notification failures.
- `node --import tsx --test scripts/tests/backend-health.test.ts`: read-only probe contract, partial outage, schema failure, missing configuration and sanitized errors.
- `npm --prefix frontend test -- backend-outage.spec.ts`: unavailable authentication, all four preview roles, persistence, session preservation and recovery retry.
- `node scripts/monitor-backend.mjs`: actual production checks. `backend-health-report.json` contains only the sanitized report; the Actions job summary records the result.

Production deployment must contain the new API handler before dispatching the monitor, otherwise the old static health response correctly fails validation.
