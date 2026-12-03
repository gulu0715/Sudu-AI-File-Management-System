const { pool } = require('../config/database');

async function attachTags(rows, database = pool) {
  if (!rows.length) return [];

  const noteIds = rows.map((row) => Number(row.id));
  const [tagRows] = await database.query(
    `SELECT nt.note_id, t.id, t.name, t.color
     FROM note_tags nt JOIN tags t ON t.id = nt.tag_id
     WHERE nt.note_id IN (?) ORDER BY t.name ASC`,
    [noteIds]
  );

  const tagsByNoteId = new Map(noteIds.map((id) => [id, []]));
  for (const tag of tagRows) {
    const noteTags = tagsByNoteId.get(Number(tag.note_id));
    noteTags?.push({
      id: Number(tag.id),
      name: tag.name,
      color: tag.color
    });
  }

  return rows.map((row) => ({
    ...row,
    is_pinned: Boolean(Number(row.is_pinned)),
    tags: tagsByNoteId.get(Number(row.id)) || []
  }));
}

module.exports = { attachTags };
