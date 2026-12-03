const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');

const { pool } = require('../src/config/database');
const app = require('../src/app');
const { initializeDatabase } = require('../src/config/init-db');

test('API security and validation boundaries', async (t) => {
  const databaseName = process.env.MYSQLDATABASE || process.env.DB_NAME;
  assert.equal(
    process.env.CI_MYSQL_INTEGRATION === 'true' && databaseName === 'aurora_notes_test',
    true,
    'Refusing to run integration tests unless CI_MYSQL_INTEGRATION=true and the database is aurora_notes_test.'
  );

  const prefix = `SEC${randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const createdNoteIds = [];
  const createdTagIds = [];
  let httpServer;

  t.after(async () => {
    try {
      if (httpServer?.listening) {
        await new Promise((resolve, reject) => {
          httpServer.close((error) => error ? reject(error) : resolve());
        });
      }
      if (createdNoteIds.length) {
        await pool.query('DELETE FROM notes WHERE id IN (?)', [createdNoteIds]);
      }
      if (createdTagIds.length) {
        await pool.query('DELETE FROM tags WHERE id IN (?)', [createdTagIds]);
      }
    } finally {
      await pool.end();
    }
  });

  await initializeDatabase();
  httpServer = app.listen(0, '127.0.0.1');
  await once(httpServer, 'listening');
  const address = httpServer.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  async function callApi(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    const request = { method: options.method || 'GET', headers };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      request.body = JSON.stringify(options.body);
    }
    const response = await fetch(`${baseUrl}${path}`, request);
    const text = await response.text();
    return {
      status: response.status,
      data: text ? JSON.parse(text) : null,
      headers: response.headers
    };
  }

  await t.test('Helmet headers are present and Express does not expose its signature', async () => {
    const health = await callApi('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');
    assert.equal(health.headers.get('x-powered-by'), null);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(health.headers.get('content-security-policy'));
  });

  await t.test('unknown API routes return a JSON 404 response', async () => {
    const missing = await callApi('/api/not-a-real-endpoint');
    assert.equal(missing.status, 404);
    assert.equal(missing.data.error, 'API route not found');
  });

  await t.test('malformed and oversized JSON bodies return controlled errors', async () => {
    const malformed = await fetch(`${baseUrl}/api/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json'
    });
    assert.equal(malformed.status, 400);
    assert.equal((await malformed.json()).error, 'Request body must be valid JSON.');

    const oversizedBody = JSON.stringify({
      title: 'Oversized request',
      content: 'x'.repeat(1024 * 1024)
    });
    const oversized = await fetch(`${baseUrl}/api/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: oversizedBody
    });
    assert.equal(oversized.status, 413);
    assert.equal((await oversized.json()).error, 'Request body is too large.');
  });

  const firstTagName = `${prefix}-Alpha`;
  const secondTagName = `${prefix}-Beta`;
  const firstTagResponse = await callApi('/api/tags', {
    method: 'POST',
    body: { name: firstTagName, color: '#54C8D5' }
  });
  assert.equal(firstTagResponse.status, 201);
  const firstTagId = Number(firstTagResponse.data.tag.id);
  createdTagIds.push(firstTagId);

  const secondTagResponse = await callApi('/api/tags', {
    method: 'POST',
    body: { name: secondTagName, color: '#9B8CFF' }
  });
  assert.equal(secondTagResponse.status, 201);
  const secondTagId = Number(secondTagResponse.data.tag.id);
  createdTagIds.push(secondTagId);

  await t.test('tag updates reject duplicate names and normalize valid colors', async () => {
    const duplicateRename = await callApi(`/api/tags/${secondTagId}`, {
      method: 'PATCH',
      body: { name: firstTagName, color: '#54C8D5' }
    });
    assert.equal(duplicateRename.status, 409);

    const renamed = await callApi(`/api/tags/${secondTagId}`, {
      method: 'PATCH',
      body: { name: `${prefix}-Renamed`, color: '#aabbcc' }
    });
    assert.equal(renamed.status, 200);
    assert.equal(renamed.data.tag.color, '#AABBCC');

    const invalidColor = await callApi(`/api/tags/${secondTagId}`, {
      method: 'PATCH',
      body: { name: `${prefix}-Invalid`, color: 'blue' }
    });
    assert.equal(invalidColor.status, 400);

    const missingTag = await callApi('/api/tags/987654321', {
      method: 'PATCH',
      body: { name: `${prefix}-Missing`, color: '#AABBCC' }
    });
    assert.equal(missingTag.status, 404);
  });

  const noteTitle = `${prefix} API boundary note`;
  const createdNote = await callApi('/api/notes', {
    method: 'POST',
    body: { title: noteTitle, content: 'Boundary test content', tagIds: [firstTagId, firstTagId] }
  });
  assert.equal(createdNote.status, 201);
  const noteId = Number(createdNote.data.note.id);
  createdNoteIds.push(noteId);
  assert.deepEqual(createdNote.data.note.tags.map((tag) => Number(tag.id)), [firstTagId]);

  await t.test('search rejects repeated query values and filters valid text', async () => {
    const matched = await callApi(`/api/notes?search=${encodeURIComponent(prefix)}`);
    assert.equal(matched.status, 200);
    assert.ok(matched.data.notes.some((note) => Number(note.id) === noteId));

    const repeated = await callApi('/api/notes?search=first&search=second');
    assert.equal(repeated.status, 400);
    assert.equal(repeated.data.error, 'search must be a single text value.');
  });

  await t.test('invalid IDs and invalid batch-delete payloads never delete valid records', async () => {
    const invalidId = await callApi('/api/notes/not-an-id', {
      method: 'PATCH',
      body: { title: 'Should not update' }
    });
    assert.equal(invalidId.status, 400);

    const missingId = await callApi('/api/notes/987654321', { method: 'DELETE' });
    assert.equal(missingId.status, 404);

    const invalidPayloads = [
      { ids: [] },
      { ids: [0] },
      { ids: [noteId, 'not-an-id'] },
      { ids: Array(201).fill(noteId) }
    ];
    for (const body of invalidPayloads) {
      const response = await callApi('/api/notes/batch-delete', { method: 'POST', body });
      assert.equal(response.status, 400);
    }

    const stillExists = await callApi(`/api/notes?search=${encodeURIComponent(prefix)}`);
    assert.ok(stillExists.data.notes.some((note) => Number(note.id) === noteId));

    const duplicateIds = await callApi('/api/notes/batch-delete', {
      method: 'POST',
      body: { ids: [noteId, noteId] }
    });
    assert.equal(duplicateIds.status, 200);
    assert.equal(duplicateIds.data.deletedCount, 1);
  });
});
