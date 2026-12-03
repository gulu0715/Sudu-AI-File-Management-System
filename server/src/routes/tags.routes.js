const express = require('express');
const { pool } = require('../config/database');

const router = express.Router();

function validateTag(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const color = typeof body.color === 'string' ? body.color : '#9B8CFF';
  if (!name || name.length > 24) return { error: 'Tag name is required and must be 24 characters or fewer.' };
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return { error: 'Tag color must be a six-digit hex color.' };
  return { value: { name, color: color.toUpperCase() } };
}

router.get('/', async (_req, res, next) => {
  try {
    const [tags] = await pool.query(
      `SELECT t.id, t.name, t.color, COUNT(nt.note_id) AS note_count
       FROM tags t LEFT JOIN note_tags nt ON nt.tag_id = t.id
       GROUP BY t.id ORDER BY t.name ASC`
    );
    res.json({ tags: tags.map((tag) => ({ ...tag, note_count: Number(tag.note_count) })) });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  const checked = validateTag(req.body || {});
  if (checked.error) return res.status(400).json({ error: checked.error });
  try {
    const [result] = await pool.execute(
      'INSERT INTO tags (name, color) VALUES (?, ?)',
      [checked.value.name, checked.value.color]
    );
    res.status(201).json({ tag: { id: result.insertId, ...checked.value, note_count: 0 } });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'A tag with this name already exists.' });
    next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid tag ID.' });
  const checked = validateTag(req.body || {});
  if (checked.error) return res.status(400).json({ error: checked.error });
  try {
    const [result] = await pool.execute(
      'UPDATE tags SET name = ?, color = ? WHERE id = ?',
      [checked.value.name, checked.value.color, id]
    );
    if (!result.affectedRows) {
      const [rows] = await pool.execute('SELECT id FROM tags WHERE id = ?', [id]);
      if (!rows.length) return res.status(404).json({ error: 'Tag not found.' });
    }
    const [rows] = await pool.execute('SELECT id, name, color FROM tags WHERE id = ?', [id]);
    res.json({ tag: rows[0] });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'A tag with this name already exists.' });
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid tag ID.' });
  try {
    const [result] = await pool.execute('DELETE FROM tags WHERE id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Tag not found.' });
    res.status(204).end();
  } catch (error) { next(error); }
});

module.exports = router;
