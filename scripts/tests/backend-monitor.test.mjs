import test from 'node:test';
import assert from 'node:assert/strict';
import { checkBackend } from '../monitor-backend.mjs';
import { reconcileIncident } from '../notify-backend-health.mjs';
const healthy = () => ({ status: 'ok', accountsConfigured: true, checkedAt: new Date().toISOString(), databaseCheckedAt: new Date().toISOString(), checks: { api: { status: 'ok' }, database: { status: 'ok' }, authentication: { status: 'ok' } } });
const response = (body, status = 200) => new Response(JSON.stringify(body), { status });
test('only fresh database, auth and API success is healthy; no retries on success', async () => {
  let calls = 0;
  const result = await checkBackend({ fetcher: async () => { calls++; return response(healthy()); } });
  assert.equal(result.status, 'ok'); assert.equal(calls, 1);
});
for (const scenario of ['old static health', 'stale database', 'database unavailable', 'auth unavailable', 'unconfigured', 'bad JSON', 'network']) test('fails and retries: ' + scenario, async () => {
  let calls = 0, waits = 0;
  const result = await checkBackend({ delay: async () => { waits++; }, fetcher: async () => {
    calls++; const data = healthy();
    if (scenario === 'network') throw new TypeError('Sensitive provider details must not be logged');
    if (scenario === 'bad JSON') return new Response('<html>');
    if (scenario === 'old static health') return response({ status: 'ok', accountsConfigured: true });
    if (scenario === 'stale database') data.databaseCheckedAt = '2000-01-01T00:00:00Z';
    if (scenario === 'database unavailable') data.checks.database.status = 'unavailable';
    if (scenario === 'auth unavailable') data.checks.authentication.status = 'unavailable';
    if (scenario === 'unconfigured') data.accountsConfigured = false;
    return response(data, scenario.includes('unavailable') ? 503 : 200);
  } });
  assert.equal(result.status, 'failed'); assert.equal(calls, 3); assert.equal(waits, 2); assert.ok(!JSON.stringify(result).includes('Sensitive'));
});
test('notification drill checks live services but explicitly labels intentional failure', async () => {
  const result = await checkBackend({ fetcher: async () => response(healthy()), drill: true });
  assert.equal(result.status, 'failed'); assert.equal(result.drill, true); assert.equal(result.checks.database, 'ok');
});
const options = { repository: 'Saad4Dev/campusconnect-portal', token: 'test-token', runURL: 'https://github.com/Saad4Dev/campusconnect-portal/actions/runs/123' };
test('failure creates assigned notification, repeats deduplicate, recovery closes only bot-owned monitor incidents', async () => {
  const calls = [], issues = [];
  const fetcher = async (url, request) => {
    calls.push({ url, method: request.method, body: request.body && JSON.parse(request.body) });
    if (request.method === 'GET') return response(issues);
    if (url.endsWith('/issues')) { const body = JSON.parse(request.body); issues.push({ ...body, number: 42, user: { login: 'github-actions[bot]' } }); return response({ html_url: 'https://github.com/Saad4Dev/campusconnect-portal/issues/42' }, 201); }
    return response({});
  };
  const failed = { status: 'failed', reason: 'Database unavailable', checkedAt: new Date().toISOString() };
  await reconcileIncident(failed, { ...options, fetcher });
  assert.deepEqual(calls[1].body.assignees, ['Saad4Dev']); assert.ok(calls[1].body.body.includes('@Saad4Dev'));
  await reconcileIncident(failed, { ...options, fetcher });
  assert.equal(calls.filter(x => x.method === 'POST').length, 1);
  issues.push({ ...issues[0], number: 99, user: { login: 'Saad4Dev' } });
  await reconcileIncident({ status: 'ok', checkedAt: new Date().toISOString() }, { ...options, fetcher });
  assert.equal(calls.filter(x => x.method === 'PATCH').length, 1); assert.equal(calls.at(-1).body.state, 'closed');
});
test('notification API failure is not silently swallowed', async () => {
  await assert.rejects(reconcileIncident({ status: 'failed' }, { ...options, fetcher: async () => response({}, 403) }), /notification failed \(403\)/);
});
