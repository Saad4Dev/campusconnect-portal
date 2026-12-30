import { writeFileSync, appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const production = 'https://campusconnect-portal-mu.vercel.app';
export async function checkBackend({ baseURL = production, fetcher = fetch, attempts = 3, delay = ms => new Promise(resolve => setTimeout(resolve, ms)), drill = false } = {}) {
  const checkedAt = new Date().toISOString();
  let reason = 'The production API could not be reached.';
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetcher(baseURL + '/api/health', { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(15000), redirect: 'error' });
      const data = await response.json();
      const fresh = timestamp => Number.isFinite(Date.parse(timestamp)) && Math.abs(Date.now() - Date.parse(timestamp)) < 120000;
      const checks = ['api', 'database', 'authentication'];
      if (response.status === 200 && data.status === 'ok' && data.accountsConfigured === true && checks.every(key => data.checks?.[key]?.status === 'ok') && fresh(data.checkedAt) && fresh(data.databaseCheckedAt)) {
        return { status: drill ? 'failed' : 'ok', checkedAt, attempts: attempt, drill, checks: Object.fromEntries(checks.map(key => [key, 'ok'])), reason: drill ? 'Notification drill: the live backend passed, but an alert is intentionally being tested.' : 'Production API, live PostgreSQL query and authentication service passed.' };
      }
      reason = 'Production health check failed (HTTP ' + response.status + '): ' + checks.filter(key => data.checks?.[key]?.status !== 'ok').join(', ');
      if (response.status === 200) reason = 'Production returned an incomplete, degraded or stale health response.';
    } catch { reason = 'Production API request failed, timed out, redirected or returned an invalid response.'; }
    if (attempt < attempts) await delay(5000);
  }
  return { status: 'failed', checkedAt, attempts, drill: false, reason };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const report = await checkBackend({ drill: process.env.HEALTH_ALERT_DRILL === 'true' });
  writeFileSync('backend-health-report.json', JSON.stringify(report, null, 2));
  const summary = `## CampusConnect backend health\n\nStatus: **${report.status}**\n\n${report.reason}\n\nChecked: ${report.checkedAt} · Attempts: ${report.attempts}\n`;
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  console.log(summary);
  if (report.status !== 'ok') process.exitCode = 1;
}
