const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');

const { pool, checkDatabaseConnection } = require('../src/config/database');
const app = require('../src/app');
const { initializeDatabase } = require('../src/config/init-db');
const { attachTags } = require('../src/utils/notes');

const databaseName = process.env.MYSQLDATABASE || process.env.DB_NAME;
const integrationEnabled = process.env.CI_MYSQL_INTEGRATION === 'true';

test('MySQL schema, transactions, indexes and relationship integrity', async (t) => {
  assert.equal(
    integrationEnabled && databaseName === 'aurora_notes_test',
    true,
    'Refusing to run integration tests unless CI_MYSQL_INTEGRATION=true and the database is aurora_notes_test.'
  );

  const suffix = randomUUID().replace(/-/g, '').slice(0, 14);
  const prefix = `IT${suffix}`;
  const createdNoteIds = [];
  const createdTagIds = [];
  let httpServer = null;
  let apiBaseUrl = '';

  async function createTag(label) {
    const name = `${prefix}-${label}`;
    const [result] = await pool.execute(
      'INSERT INTO tags (name, color) VALUES (?, ?)',
      [name, '#9B8CFF']
    );
    createdTagIds.push(result.insertId);
    return result.insertId;
  }

  async function createNote(label, pinned = false) {
    const title = `${prefix} ${label}`;
    const [result] = await pool.execute(
      'INSERT INTO notes (title, content, is_pinned) VALUES (?, ?, ?)',
      [title, `Integration test content: ${label}`, pinned ? 1 : 0]
    );
    createdNoteIds.push(result.insertId);
    return result.insertId;
  }

  async function linkNoteTag(noteId, tagId) {
    await pool.execute(
      'INSERT INTO note_tags (note_id, tag_id) VALUES (?, ?)',
      [noteId, tagId]
    );
  }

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
  await initializeDatabase();

  httpServer = app.listen(0, '127.0.0.1');
  await once(httpServer, 'listening');
  const address = httpServer.address();
  apiBaseUrl = `http://127.0.0.1:${address.port}`;

  async function callApi(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    const init = { method: options.method || 'GET', headers };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }
    const response = await fetch(`${apiBaseUrl}${path}`, init);
    const data = response.status === 204 ? null : await response.json();
    return { status: response.status, data };
  }

  await t.test('database is reachable and schema initialization is idempotent', async () => {
    assert.equal(await checkDatabaseConnection(), true);

    const [tables] = await pool.execute(
      `SELECT table_name, engine
       FROM information_schema.tables
       WHERE table_schema = DATABASE()
         AND table_name IN ('notes', 'tags', 'note_tags')`
    );

    assert.deepEqual(
      tables.map((table) => String(table.TABLE_NAME || table.table_name).toLowerCase()).sort(),
      ['note_tags', 'notes', 'tags']
    );
    assert.ok(tables.every((table) => String(table.ENGINE || table.engine) === 'InnoDB'));
  });

  await t.test('note/tag mapping is read correctly before transaction commit', async () => {
    const connection = await pool.getConnection();
    const tagAlpha = await createTag('Alpha');
    const tagBeta = await createTag('Beta');
    const noteId = await createNote('mapping', true);

    try {
      await connection.beginTransaction();
      await connection.execute(
        'INSERT INTO note_tags (note_id, tag_id) VALUES (?, ?), (?, ?)',
        [noteId, tagAlpha, noteId, tagBeta]
      );

      const [rows] = await connection.execute(
        'SELECT id, title, content, is_pinned FROM notes WHERE id = ?',
        [noteId]
      );
      const [mappedNote] = await attachTags(rows, connection);

      assert.ok(mappedNote);
      assert.equal(mappedNote.is_pinned, true);
      assert.equal(mappedNote.title, `${prefix} mapping`);
      assert.deepEqual(
        mappedNote.tags.map((tag) => tag.name),
        [`${prefix}-Alpha`, `${prefix}-Beta`]
      );
      assert.ok(mappedNote.tags.every((tag) => Number.isSafeInteger(tag.id)));

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  });

  await t.test('duplicate note/tag assignments are rejected by the composite primary key', async () => {
    const tagId = await createTag('Dup');
    const noteId = await createNote('unique-link');
    await linkNoteTag(noteId, tagId);

    await assert.rejects(
      pool.execute(
        'INSERT INTO note_tags (note_id, tag_id) VALUES (?, ?)',
        [noteId, tagId]
      ),
      (error) => error.code === 'ER_DUP_ENTRY'
    );

    const [[row]] = await pool.execute(
      'SELECT COUNT(*) AS link_count FROM note_tags WHERE note_id = ? AND tag_id = ?',
      [noteId, tagId]
    );
    assert.equal(Number(row.link_count), 1);
  });

  await t.test('deleting a tag removes only its links and preserves the note', async () => {
    const tagToDelete = await createTag('DelA');
    const tagToKeep = await createTag('Keep');
    const noteId = await createNote('tag-cascade');
    await linkNoteTag(noteId, tagToDelete);
    await linkNoteTag(noteId, tagToKeep);

    await pool.execute('DELETE FROM tags WHERE id = ?', [tagToDelete]);

    const [[note]] = await pool.execute('SELECT id FROM notes WHERE id = ?', [noteId]);
    assert.ok(note);

    const [[linkCount]] = await pool.execute(
      'SELECT COUNT(*) AS total FROM note_tags WHERE note_id = ?',
      [noteId]
    );
    assert.equal(Number(linkCount.total), 1);

    const [mapped] = await attachTags([
      { id: noteId, title: 'tag-cascade', content: '', is_pinned: 0 }
    ]);
    assert.deepEqual(mapped.tags.map((tag) => tag.id), [Number(tagToKeep)]);
  });

  await t.test('deleting a note cascades to all note/tag links', async () => {
    const tagOne = await createTag('NDelA');
    const tagTwo = await createTag('NDelB');
    const noteId = await createNote('note-cascade');
    await linkNoteTag(noteId, tagOne);
    await linkNoteTag(noteId, tagTwo);

    await pool.execute('DELETE FROM notes WHERE id = ?', [noteId]);

    const [[row]] = await pool.execute(
      'SELECT COUNT(*) AS total FROM note_tags WHERE note_id = ?',
      [noteId]
    );
    assert.equal(Number(row.total), 0);
  });

  await t.test('foreign-key failure can be rolled back without leaving an orphan note', async () => {
    const title = `${prefix} rollback-check`;
    const connection = await pool.getConnection();
    let noteId;

    try {
      await connection.beginTransaction();
      const [insert] = await connection.execute(
        'INSERT INTO notes (title, content) VALUES (?, ?)',
        [title, 'This transaction must be rolled back.']
      );
      noteId = insert.insertId;

      await assert.rejects(
        connection.execute(
          'INSERT INTO note_tags (note_id, tag_id) VALUES (?, ?)',
          [noteId, '18446744073709551615']
        ),
        (error) => error.code === 'ER_NO_REFERENCED_ROW_2'
      );

      await connection.rollback();
    } finally {
      connection.release();
    }

    const [[remaining]] = await pool.execute(
      'SELECT COUNT(*) AS total FROM notes WHERE title = ?',
      [title]
    );
    assert.equal(Number(remaining.total), 0);
  });

  await t.test('unique tag names are enforced by the database', async () => {
    const tagName = `${prefix}-UName`;
    const tagId = await createTag('UName');

    await assert.rejects(
      pool.execute(
        'INSERT INTO tags (name, color) VALUES (?, ?)',
        [tagName.toLowerCase(), '#54C8D5']
      ),
      (error) => error.code === 'ER_DUP_ENTRY'
    );

    const [[row]] = await pool.execute('SELECT id FROM tags WHERE id = ?', [tagId]);
    assert.ok(row);
  });

  await t.test('Express API validates requests and preserves transaction integrity', async () => {
    const health = await callApi('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.database, 'connected');

    const tagName = `${prefix}-Api`;
    const createdTag = await callApi('/api/tags', {
      method: 'POST',
      body: { name: tagName, color: '#54C8D5' }
    });
    assert.equal(createdTag.status, 201);
    const tagId = Number(createdTag.data.tag.id);
    createdTagIds.push(tagId);

    const duplicateTag = await callApi('/api/tags', {
      method: 'POST',
      body: { name: tagName, color: '#54C8D5' }
    });
    assert.equal(duplicateTag.status, 409);

    const noteTitle = `${prefix} API note`;
    const createdNote = await callApi('/api/notes', {
      method: 'POST',
      body: { title: noteTitle, content: 'Created through HTTP', tagIds: [tagId] }
    });
    assert.equal(createdNote.status, 201);
    const noteId = Number(createdNote.data.note.id);
    createdNoteIds.push(noteId);
    assert.deepEqual(createdNote.data.note.tags.map((tag) => Number(tag.id)), [tagId]);

    const invalidCreateTitle = `${prefix} rejected create`;
    const invalidCreate = await callApi('/api/notes', {
      method: 'POST',
      body: { title: invalidCreateTitle, content: 'Must roll back', tagIds: [987654321] }
    });
    assert.equal(invalidCreate.status, 400);
    const [[orphanCount]] = await pool.execute(
      'SELECT COUNT(*) AS total FROM notes WHERE title = ?',
      [invalidCreateTitle]
    );
    assert.equal(Number(orphanCount.total), 0);

    const updatedTitle = `${prefix} updated API note`;
    const updated = await callApi(`/api/notes/${noteId}`, {
      method: 'PATCH',
      body: { title: updatedTitle, content: 'Updated through HTTP', isPinned: true, tagIds: [tagId] }
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.note.title, updatedTitle);
    assert.equal(updated.data.note.is_pinned, true);

    const rejectedPatch = await callApi(`/api/notes/${noteId}`, {
      method: 'PATCH',
      body: { title: `${prefix} must not persist`, tagIds: [987654321] }
    });
    assert.equal(rejectedPatch.status, 400);
    const unchanged = await callApi('/api/notes');
    assert.equal(unchanged.data.notes.find((note) => Number(note.id) === noteId).title, updatedTitle);

    const invalidPinnedFilter = await callApi('/api/notes?pinned=perhaps');
    assert.equal(invalidPinnedFilter.status, 400);
    const invalidTagFilter = await callApi('/api/notes?tagId=0');
    assert.equal(invalidTagFilter.status, 400);
    const malformedJson = await fetch(`${apiBaseUrl}/api/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json'
    });
    assert.equal(malformedJson.status, 400);

    const tagDelete = await callApi(`/api/tags/${tagId}`, { method: 'DELETE' });
    assert.equal(tagDelete.status, 204);
    const notesAfterTagDelete = await callApi('/api/notes');
    const preservedNote = notesAfterTagDelete.data.notes.find((note) => Number(note.id) === noteId);
    assert.ok(preservedNote);
    assert.deepEqual(preservedNote.tags, []);

    const batchDelete = await callApi('/api/notes/batch-delete', {
      method: 'POST',
      body: { ids: [noteId] }
    });
    assert.equal(batchDelete.status, 200);
    assert.equal(batchDelete.data.deletedCount, 1);

    const missingDelete = await callApi('/api/notes/987654321', { method: 'DELETE' });
    assert.equal(missingDelete.status, 404);
  });
});
