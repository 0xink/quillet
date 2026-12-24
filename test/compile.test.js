import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../js/compile.js';
import { EXAMPLES } from '../js/examples.js';

const picture = (src) => compile(src).match(/void main[\s\S]*?float ink/)[0];

test('every example compiles', () => {
  for (const [name, source] of Object.entries(EXAMPLES)) assert.doesNotThrow(() => compile(source), name);
});

test('numbers are always floats in the shader', () => {
  assert.match(picture('2 + 0.5'), /float picture = \(2\.0 \+ 0\.5\);/);
});

test('user names are renamed, so shader keywords are safe to use', () => {
  const out = picture('float = x\nvec2 = float * 2\nvec2');
  assert.match(out, /float v0 = p\.x;/);
  assert.match(out, /float v1 = \(v0 \* 2\.0\);/);
});

test('a name can be updated but not used before it exists', () => {
  assert.match(picture('n = 1\nn = n + 1\nn'), /v0 = \(v0 \+ 1\.0\);/);
  assert.throws(() => compile('n = n + 1\nn'), { message: /don't know what "n"/ });
});

test('a last line with a name is still drawn', () => {
  assert.match(picture('ink = x'), /float picture = v0;/);
});

test('division and powers go through the safe helpers', () => {
  assert.match(picture('x / y ^ 2 % 3'), /q_mod\(q_div\(p\.x, q_pow\(p\.y, 2\.0\)\), 3\.0\)/);
});

test('mistakes are explained', () => {
  const says = (src, message) => assert.throws(() => compile(src), { message }, src);
  says('sni(x)', /no function called sni\. Did you mean sin\?/);
  says('speed = 1\nsped * x', /Did you mean speed\?/);
  says('sin(x, y)', /takes 1 input, not 2/);
  says('sin + 1', /needs brackets/);
  says('t = 2\nt', /built in/);
  says('x\ny', /Only the last line is drawn/);
  says('# nothing', /Write something/);
  says('9'.repeat(400), /too large/);
  says('toString(1)', /no function called toString/);
  says('constructor', /don't know/);
});
