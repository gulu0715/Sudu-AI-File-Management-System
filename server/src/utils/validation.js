const MAX_TITLE_LENGTH = 120;
const MAX_CONTENT_LENGTH = 20000;
const MAX_TAG_NAME_LENGTH = 24;
const MAX_TAGS_PER_NOTE = 30;

function parseId(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validateNote(body) {
  const source = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const title = typeof source.title === 'string' ? source.title.trim() : '';
  const content = typeof source.content === 'string' ? source.content : '';
  const tagIds = source.tagIds === undefined ? [] : source.tagIds;

  if (source.content !== undefined && typeof source.content !== 'string') {
    return { error: 'Content must be text.' };
  }
  if (!title || title.length > MAX_TITLE_LENGTH) {
    return { error: `Title is required and must be ${MAX_TITLE_LENGTH} characters or fewer.` };
  }
  if (content.length > MAX_CONTENT_LENGTH) {
    return { error: `Content must be ${MAX_CONTENT_LENGTH.toLocaleString('en-US')} characters or fewer.` };
  }
  if (
    !Array.isArray(tagIds) ||
    tagIds.length > MAX_TAGS_PER_NOTE ||
    tagIds.some((id) => !parseId(id))
  ) {
    return { error: 'tagIds must be an array of valid tag IDs.' };
  }

  return {
    value: {
      title,
      content,
      tagIds: [...new Set(tagIds.map(Number))]
    }
  };
}

function validateTag(body) {
  const source = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const name = typeof source.name === 'string' ? source.name.trim() : '';
  const color = source.color === undefined ? '#9B8CFF' : source.color;

  if (!name || name.length > MAX_TAG_NAME_LENGTH) {
    return { error: `Tag name is required and must be ${MAX_TAG_NAME_LENGTH} characters or fewer.` };
  }
  if (typeof color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(color)) {
    return { error: 'Tag color must be a six-digit hex color.' };
  }

  return { value: { name, color: color.toUpperCase() } };
}

module.exports = { parseId, validateNote, validateTag };
