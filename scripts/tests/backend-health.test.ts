import test from 'node:test';
import assert from 'node:assert/strict';
import { backendHealth } from '../../server/health.js';
const previous = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_PUBLISHABLE_KEY };
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_PUBLISHABLE_KEY = 'test-public-key';
const makeFetch = (problem = '') => (async (url: string | URL | Request, request?: RequestInit) => {
  const database = String(url).endsWith('/rpc/backend_health');
  assert.equal(request?.headers && (request.headers as Record<string, string>).apikey, 'test-public-key');
  assert.ok(!(request?.headers as Record<string, string>).Authorization);
  if (problem === 'network') throw new TypeError('Provider secret details');
  if ((database && problem === 'database') || (!database && problem === 'auth')) return new Response('{}', { status: 503 });
  return Response.json(database ? { database: true, schema: problem !== 'schema', checkedAt: problem === 'stale' ? '2000-01-01' : new Date().toISOString() } : { version: 'v-test' });
}) as typeof fetch;
test('health verifies SQL and Auth without using privileged credentials', async () => {
  const r = await backendHealth(makeFetch());
  assert.equal(r.statusCode, 200); assert.equal(r.body.checks.database.status, 'ok'); assert.equal(r.body.checks.authentication.status, 'ok'); assert.ok(r.body.databaseCheckedAt);
});
for (const problem of ['network', 'database', 'auth', 'schema', 'stale']) test('honest 503 without provider details: ' + problem, async () => {
  const r = await backendHealth(makeFetch(problem));
  assert.equal(r.statusCode, 503); assert.equal(r.body.status, 'degraded'); assert.ok(!JSON.stringify(r).includes('secret'));
});
test('unconfigured services cannot report healthy', async () => {
  delete process.env.SUPABASE_URL;
  const r = await backendHealth(makeFetch()); assert.equal(r.statusCode, 503); assert.equal(r.body.accountsConfigured, false);
  if (previous.url) process.env.SUPABASE_URL = previous.url;
  else delete process.env.SUPABASE_URL;
  if (previous.key) process.env.SUPABASE_PUBLISHABLE_KEY = previous.key;
  else delete process.env.SUPABASE_PUBLISHABLE_KEY;
});
