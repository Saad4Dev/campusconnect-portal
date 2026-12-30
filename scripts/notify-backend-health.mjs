import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const marker = '<!-- campusconnect-backend-monitor:v1 -->';
export async function reconcileIncident(report, { fetcher = fetch, repository, token, runURL }) {
  if (repository !== 'Saad4Dev/campusconnect-portal' || !token) throw new Error('Monitoring notification credentials or repository are not configured.');
  const request = async (path, method = 'GET', body) => {
    const response = await fetcher('https://api.github.com/repos/' + repository + path, { method, headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`GitHub monitoring notification failed (${response.status}).`);
    return response.status === 204 ? null : response.json();
  };
  const issues = [];
  for (let page = 1; page <= 10; page++) {
    const batch = await request(`/issues?state=open&per_page=100&page=${page}`);
    issues.push(...batch.filter(issue => !issue.pull_request && issue.user?.login === 'github-actions[bot]' && issue.body?.includes(marker)));
    if (batch.length < 100) break;
  }
  const failure = report.status !== 'ok';
  const title = report.drill ? '[Monitoring drill] CampusConnect backend alert' : 'CampusConnect backend health incident';
  if (failure) {
    if (issues.some(issue => issue.title === title)) return 'Existing incident retained; duplicate notification suppressed.';
    const issue = await request('/issues', 'POST', {
      title, assignees: ['Saad4Dev'],
      body: `${marker}\n\n@Saad4Dev ${report.drill ? '**Notification drill — the production backend passed.**' : '**The production backend did not pass its health checks after retries.**'}\n\n${report.reason}\n\nChecked: ${report.checkedAt}\n\n[View the monitoring run](${runURL})\n\n[Production](https://campusconnect-portal-mu.vercel.app/) · [Supabase project](https://supabase.com/dashboard/project/xsnhwtasvujjqwzytcso)\n\nGuest preview remains available. This issue closes automatically after a successful check. No account or campus records were changed.`,
    });
    return 'Failure notification created: ' + issue.html_url;
  }
  for (const issue of issues) {
    await request(`/issues/${issue.number}/comments`, 'POST', { body: `Recovered: the production API, live PostgreSQL query and authentication service all passed at ${report.checkedAt}.\n\n[Successful monitoring run](${runURL})` });
    await request(`/issues/${issue.number}`, 'PATCH', { state: 'closed', state_reason: 'completed' });
  }
  return issues.length ? `Recovery recorded; ${issues.length} monitoring incident(s) closed.` : 'Backend healthy; no open incidents.';
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let report;
  try { report = JSON.parse(readFileSync('backend-health-report.json', 'utf8')); }
  catch { report = { status: 'failed', reason: 'The monitor did not produce a health report. Inspect the workflow run.', checkedAt: new Date().toISOString() }; }
  console.log(await reconcileIncident(report, { repository: process.env.GITHUB_REPOSITORY, token: process.env.GH_TOKEN, runURL: `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` }));
}
