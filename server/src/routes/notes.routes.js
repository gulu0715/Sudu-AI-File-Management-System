const express = require('express');
const { pool } = require('../config/database');
const { parseId, validateNote } = require('../utils/validation');

const router = express.Router();

async function attachTags(rows) {
  if (!rows.length) return [];
  const ids = rows.map((row) => row.id);
  const [tagRows] = await pool.query(
    `SELECT nt.note_id, t.id, t.name, t.color
     FROM note_tags nt JOIN tags t ON t.id = nt.tag_id
     WHERE nt.note_id IN (?) ORDER BY t.name ASC`,
    [ids]
  );
  const byNote = new Map(ids.map((id) => [id, []]));
  for (const tag of tagRows) byNote.get(tag.note_id)?.push({ id: tag.id, name: tag.name, color: tag.color });
  return rows.map((row) => ({ ...row, is_pinned: Boolean(row.is_pinned), tags: byNote.get(row.id) || [] }));
}

router.get('/', async (req, res, next) => {
  try {
    if (req.query.search !== undefined && typeof req.query.search !== 'string') {
      return res.status(400).json({ error: 'search must be a single text value.' });
    }
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 120) : '';
    const tagId = req.query.tagId === undefined ? null : parseId(req.query.tagId);
    if (req.query.tagId !== undefined && !tagId) return res.status(400).json({ error: 'Invalid tagId.' });
    if (req.query.pinned !== undefined && req.query.pinned !== 'true' && req.query.pinned !== 'false') {
      return res.status(400).json({ error: 'pinned must be true or false.' });
    }
    const pinned = req.query.pinned === 'true' ? 1 : req.query.pinned === 'false' ? 0 : null;
    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(n.title LIKE ? OR n.content LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (tagId) {
      conditions.push('EXISTS (SELECT 1 FROM note_tags ntf WHERE ntf.note_id = n.id AND ntf.tag_id = ?)');
      params.push(tagId);
    }
    if (pinned !== null) {
      conditions.push('n.is_pinned = ?');
      params.push(pinned);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(
      `SELECT n.id, n.title, n.content, n.is_pinned, n.created_at, n.updated_at
       FROM notes n ${where}
       ORDER BY n.is_pinned DESC, n.updated_at DESC, n.id DESC`,
      params
    );
    res.json({ notes: await attachTags(rows) });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  const checked = validateNote(req.body || {});
  if (checked.error) return res.status(400).json({ error: checked.error });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute(
      'INSERT INTO notes (title, content) VALUES (?, ?)',
      [checked.value.title, checked.value.content]
    );
    if (checked.value.tagIds.length) {
      const [tags] = await connection.query('SELECT id FROM tags WHERE id IN (?)', [checked.value.tagIds]);
      if (tags.length !== checked.value.tagIds.length) throw Object.assign(new Error('One or more tags do not exist.'), { status: 400 });
      await connection.query(
        'INSERT INTO note_tags (note_id, tag_id) VALUES ?',
        [checked.value.tagIds.map((id) => [result.insertId, id])]
      );
    }
    await connection.commit();
    const [rows] = await pool.query(
      'SELECT id, title, content, is_pinned, created_at, updated_at FROM notes WHERE id = ?',
      [result.insertId]
    );
    res.status(201).json({ note: (await attachTags(rows))[0] });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally { connection.release(); }
});

router.patch('/:id', async (req, res, next) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid note ID.' });
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object.' });
  }
  const supportedFields = ['title', 'content', 'tagIds', 'isPinned'];
  if (!supportedFields.some((field) => Object.prototype.hasOwnProperty.call(body, field))) {
    return res.status(400).json({ error: 'Provide at least one supported field to update.' });
  }
  const fields = [];
  const values = [];
  if (body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 120) {
      return res.status(400).json({ error: 'Title is required and must be 120 characters or fewer.' });
    }
    fields.push('title = ?'); values.push(body.title.trim());
  }
  if (body.content !== undefined) {
    if (typeof body.content !== 'string' || body.content.length > 20000) {
      return res.status(400).json({ error: 'Content must be text and 20,000 characters or fewer.' });
    }
    fields.push('content = ?'); values.push(body.content);
  }
  if (body.tagIds !== undefined && (
    !Array.isArray(body.tagIds) || body.tagIds.length > 30 || body.tagIds.some((tagId) => !parseId(tagId))
  )) {
    return res.status(400).json({ error: 'tagIds must be an array of valid tag IDs.' });
  }
  if (body.isPinned !== undefined) {
    if (typeof body.isPinned !== 'boolean') return res.status(400).json({ error: 'isPinned must be a boolean.' });
    fields.push('is_pinned = ?'); values.push(body.isPinned ? 1 : 0);
  }
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [existing] = await connection.execute('SELECT id FROM notes WHERE id = ? FOR UPDATE', [id]);
    if (!existing.length) { await connection.rollback(); return res.status(404).json({ error: 'Note not found.' }); }
    if (fields.length) {
      values.push(id);
      await connection.execute(`UPDATE notes SET ${fields.join(', ')} WHERE id = ?`, values);
    }
    if (body.tagIds !== undefined) {
      const tagIds = [...new Set(body.tagIds.map(Number))];
      if (tagIds.length) {
        const [tags] = await connection.query('SELECT id FROM tags WHERE id IN (?)', [tagIds]);
        if (tags.length !== tagIds.length) throw Object.assign(new Error('One or more tags do not exist.'), { status: 400 });
      }
      await connection.execute('DELETE FROM note_tags WHERE note_id = ?', [id]);
      if (tagIds.length) await connection.query(
        'INSERT INTO note_tags (note_id, tag_id) VALUES ?',
        [tagIds.map((tagId) => [id, tagId])]
      );
    }
    await connection.commit();
    const [rows] = await pool.query(
      'SELECT id, title, content, is_pinned, created_at, updated_at FROM notes WHERE id = ?',
      [id]
    );
    res.json({ note: (await attachTags(rows))[0] });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally { connection.release(); }
});

router.delete('/:id', async (req, res, next) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid note ID.' });
  try {
    const [result] = await pool.execute('DELETE FROM notes WHERE id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Note not found.' });
    res.status(204).end();
  } catch (error) { next(error); }
});

router.post('/batch-delete', async (req, res, next) => {
  const ids = req.body?.ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > 200 || ids.some((id) => !parseId(id))) {
    return res.status(400).json({ error: 'ids must contain 1 to 200 valid note IDs.' });
  }
  try {
    const [result] = await pool.query('DELETE FROM notes WHERE id IN (?)', [[...new Set(ids.map(Number))]]);
    res.json({ deletedCount: result.affectedRows });
  } catch (error) { next(error); }
});

module.exports = router;
