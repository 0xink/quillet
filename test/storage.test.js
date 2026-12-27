import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../js/storage.js';
import { createDrafts } from '../js/drafts.js';

function browserStorage() {
  const data = new Map();
  return {
    data,
    full: false,
    getItem: (key) => data.get(key) ?? null,
    setItem(key, value) {
      if (this.full) throw new Error('QuotaExceededError');
      data.set(key, value);
    },
  };
}

test('values go to the browser storage when it works', () => {
  const real = browserStorage();
  const storage = createStorage(() => real);
  storage.setItem('a', 'one');
  assert.equal(real.data.get('a'), 'one');
  real.data.set('b', 'from last time');
  assert.equal(storage.getItem('b'), 'from last time');
});

test('blocked storage still works until the page closes', () => {
  const storage = createStorage(() => {
    throw new Error('SecurityError');
  });
  assert.equal(storage.getItem('a'), null);
  storage.setItem('a', 60);
  assert.equal(storage.getItem('a'), '60');
});

test('full storage does not lose what was typed last', () => {
  const real = browserStorage();
  const storage = createStorage(() => real);
  const drafts = createDrafts(storage);
  drafts.type('saved');
  real.full = true;
  drafts.type('too long to save');
  assert.equal(drafts.latest(), 'too long to save');
  real.full = false;
  drafts.type('short');
  assert.equal(drafts.latest(), 'short');
  assert.equal(real.data.get('quillet.draft'), 'short');
});
