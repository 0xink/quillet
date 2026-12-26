import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decode, encode } from '../js/link.js';
import { createDrafts } from '../js/drafts.js';

test('a program survives the trip through a link', () => {
  const source = '# caf\u00e9, \u03c0 and \ud83c\udf00\nx * y';
  assert.equal(decode(encode(source)), source);
  assert.match(encode(source), /^[A-Za-z0-9_-]+$/);
});

test('bad base64 and half a character are refused', () => {
  assert.throws(() => decode('%%%'));
  assert.throws(() => decode(encode('\u03c0').slice(0, 2)));
});

test('typing on an example does not destroy the previous edit', () => {
  const data = new Map();
  const drafts = createDrafts({
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
  });
  drafts.open('example');
  drafts.type('mine');
  drafts.type('mine, longer');
  assert.equal(drafts.earlier(), null);
  drafts.open('another example');
  drafts.type('another example!');
  assert.equal(drafts.earlier(), 'mine, longer');
  // carrying on with the last edit keeps what was set aside
  drafts.open(drafts.latest());
  drafts.type('another example!!');
  assert.equal(drafts.earlier(), 'mine, longer');
});
