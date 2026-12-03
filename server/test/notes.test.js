const test = require('node:test');
const assert = require('node:assert/strict');
const { attachTags } = require('../src/utils/notes');

test('attachTags returns an empty array without querying the database', async () => {
  let queryCalled = false;
  const database = {
    async query() {
      queryCalled = true;
      return [[]];
    }
  };

  assert.deepEqual(await attachTags([], database), []);
  assert.equal(queryCalled, false);
});

test('attachTags maps tag rows to the correct notes and normalizes database types', async () => {
  let capturedSql = '';
  let capturedParams;
  const database = {
    async query(sql, params) {
      capturedSql = sql;
      capturedParams = params;
      return [[
        { note_id: '10', id: '4', name: 'Ideas', color: '#9B8CFF' },
        { note_id: 10, id: 5, name: 'Work', color: '#54C8D5' }
      ]];
    }
  };

  const result = await attachTags([
    { id: 10, title: 'First', is_pinned: 1 },
    { id: '20', title: 'Second', is_pinned: 0 }
  ], database);

  assert.match(capturedSql, /FROM note_tags nt JOIN tags t/);
  assert.deepEqual(capturedParams, [[10, 20]]);
  assert.deepEqual(result, [
    {
      id: 10,
      title: 'First',
      is_pinned: true,
      tags: [
        { id: 4, name: 'Ideas', color: '#9B8CFF' },
        { id: 5, name: 'Work', color: '#54C8D5' }
      ]
    },
    {
      id: '20',
      title: 'Second',
      is_pinned: false,
      tags: []
    }
  ]);
});
