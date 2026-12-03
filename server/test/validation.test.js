const test = require('node:test');
const assert = require('node:assert/strict');
const { parseId, validateNote, validateNotePatch, validateTag } = require('../src/utils/validation');

test('parseId accepts positive safe integer IDs and digit strings', () => {
  assert.equal(parseId(7), 7);
  assert.equal(parseId('007'), 7);
});

test('parseId rejects invalid, unsafe, and non-integer IDs', () => {
  for (const value of [0, -1, 1.5, '1.5', '1e2', '', ' 3 ', NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, null, {}]) {
    assert.equal(parseId(value), null, `Expected ${String(value)} to be rejected`);
  }
});

test('validateNote trims the title and removes duplicate tag IDs', () => {
  assert.deepEqual(validateNote({
    title: '  Meeting notes  ',
    content: 'Agenda',
    tagIds: [1, '2', 1]
  }), {
    value: { title: 'Meeting notes', content: 'Agenda', tagIds: [1, 2] }
  });
});

test('validateNote allows empty content and omitted tags', () => {
  assert.deepEqual(validateNote({ title: 'Quick note' }), {
    value: { title: 'Quick note', content: '', tagIds: [] }
  });
});

test('validateNote rejects missing titles, oversized content, and invalid tag IDs', () => {
  assert.ok(validateNote({ title: '   ' }).error);
  assert.ok(validateNote({ title: 'x'.repeat(121) }).error);
  assert.ok(validateNote({ title: 'Valid', content: 'x'.repeat(20001) }).error);
  assert.ok(validateNote({ title: 'Valid', content: 123 }).error);
  assert.ok(validateNote({ title: 'Valid', content: null }).error);
  assert.ok(validateNote({ title: 'Valid', tagIds: [1, 'invalid'] }).error);
  assert.ok(validateNote({ title: 'Valid', tagIds: Array(31).fill(1) }).error);
});

test('validateNotePatch validates and normalizes only the supplied fields', () => {
  assert.deepEqual(validateNotePatch({
    title: '  Updated title  ',
    content: '',
    tagIds: [3, '4', 3],
    isPinned: false,
    ignored: 'extra field'
  }), {
    value: {
      title: 'Updated title',
      content: '',
      tagIds: [3, 4],
      isPinned: false
    }
  });
  assert.deepEqual(validateNotePatch({ isPinned: true }), {
    value: { isPinned: true }
  });
});

test('validateNotePatch rejects malformed and empty update requests', () => {
  for (const body of [null, [], 'text', {}, { ignored: true }]) {
    assert.ok(validateNotePatch(body).error);
  }
  assert.ok(validateNotePatch({ title: '   ' }).error);
  assert.ok(validateNotePatch({ title: 'x'.repeat(121) }).error);
  assert.ok(validateNotePatch({ content: 10 }).error);
  assert.ok(validateNotePatch({ content: 'x'.repeat(20001) }).error);
  assert.ok(validateNotePatch({ tagIds: null }).error);
  assert.ok(validateNotePatch({ tagIds: [0] }).error);
  assert.ok(validateNotePatch({ tagIds: Array(31).fill(1) }).error);
  assert.ok(validateNotePatch({ isPinned: 'true' }).error);
});

test('validateTag trims names and normalizes hex colors', () => {
  assert.deepEqual(validateTag({ name: '  Work  ', color: '#aBc123' }), {
    value: { name: 'Work', color: '#ABC123' }
  });
});

test('validateTag rejects invalid names and colors', () => {
  assert.ok(validateTag({ name: '' }).error);
  assert.ok(validateTag({ name: 'x'.repeat(25) }).error);
  assert.ok(validateTag({ name: 'Work', color: 'red' }).error);
  assert.ok(validateTag({ name: 'Work', color: '#12345' }).error);
  assert.ok(validateTag({ name: 'Work', color: 123 }).error);
  assert.deepEqual(validateTag({ name: 'Work' }), {
    value: { name: 'Work', color: '#9B8CFF' }
  });
});
