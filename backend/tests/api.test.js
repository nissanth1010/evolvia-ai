const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server');

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('GET /api/health returns 200 and service metadata', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.service, 'EVOLVIA AI API');
  assert.equal(typeof body.supabaseConfigured, 'boolean');
  assert.equal(typeof body.geminiConfigured, 'boolean');
});

test('Protected routes reject unauthenticated requests with 401', async () => {
  const endpoints = [
    '/api/profile',
    '/api/academics/enrollments',
    '/api/marks/analytics',
    '/api/timetable',
    '/api/homework',
    '/api/exams',
    '/api/notes',
    '/api/study-plans',
    '/api/dashboard/summary'
  ];

  for (const path of endpoints) {
    const res = await fetch(`${baseUrl}${path}`);
    assert.equal(res.status, 401, `Expected 401 for ${path}`);
    const body = await res.json();
    assert.equal(body.error.code, 'UNAUTHORIZED');
  }
});

test('POST /api/ai/chat rejects unauthenticated requests with 401', async () => {
  const res = await fetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Hello' })
  });
  assert.equal(res.status, 401);
});

test('Unknown routes return 404 JSON error', async () => {
  const res = await fetch(`${baseUrl}/api/does-not-exist`);
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.equal(body.error.code, 'NOT_FOUND');
});
