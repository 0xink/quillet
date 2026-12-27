import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../js/compile.js';
import { EXAMPLES } from '../js/examples.js';

const picture = (src) => compile(src).match(/void main[\s\S]*?float ink/)[0];

test('every example compiles', () => {
  for (const [name, source] of Object.entries(EXAMPLES))
    assert.doesNotThrow(() => compile(source), name);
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

test('repeat becomes a bounded loop, and its names survive it', () => {
  const out = picture('repeat 3\n  n = i * 2\nend\nn');
  const declared = /float v0 = 0\.0;/;
  const loop = /for \(int k0 = 0; k0 < 3; k0\+\+\) \{/;
  const assigned = /v0 = \(float\(k0\) \* 2\.0\);/;
  const inOrder = [declared, loop, assigned].map((part) => part.source).join('[\\s\\S]*');
  assert.match(out, new RegExp(inOrder));
});

test('loops cannot run away with the graphics card', () => {
  const says = (src, message) => assert.throws(() => compile(src), { message }, src);
  says('repeat 1000\nn = 1\nend\nx', /too many turns/);
  says('repeat 30\nrepeat 30\nn = 1\nend\nend\nx', /too many turns/);
  says('repeat 250\nn = 1\nend\n'.repeat(3) + 'x', /all loops together get 600/);
  says('repeat 400\nn = 1\nend\nx', /the limit is 300/);
  says('repeat 2.5\nend\nx', /whole number/);
  says('repeat 2\nn = 1', /needs an "end"/);
  says('end', /no repeat/);
  says('repeat 2\nx\nend\nx', /Only the last line/);
  says('i', /only works inside repeat/);
  says('repeat 2\nn = 1\nend', /Finish with a line/);
});

test('the work for each pixel is capped, not only the turns', () => {
  const heavy = (turns, calls) =>
    `n = 0\nrepeat ${turns}\nn = n + ${Array(calls).fill('noise(x, n)').join(' + ')}\nend\nn`;
  assert.doesNotThrow(() => compile(heavy(100, 2)));
  assert.throws(() => compile(heavy(300, 20)), { message: /too much work for every pixel/ });
  // the same loop is fine once, but not many times a frame
  assert.doesNotThrow(() => compile(heavy(100, 4)));
  assert.throws(() => compile(`${heavy(100, 4)}\nkeep = n\nkeep`.replace('\nn\n', '\n')), {
    message: /uses keep/,
  });
});

test('keeping a value turns a program into a simulation', () => {
  assert.doesNotMatch(compile('x'), /#define MEMORY/);
  const out = compile('keep = past(1, 0) + 0.1\nkeep');
  assert.match(out, /#define MEMORY/);
  assert.match(out, /float v0 = \(q_past\(1\.0, 0\.0\) \+ 0\.1\);/);
  assert.match(out, /if \(uStep > 0\.5\) colour = vec4\(clamp\(v0,/);
});

test('reading back what was never kept is a mistake', () => {
  const says = (src, message, line, col) =>
    assert.throws(() => compile(src), { message, line, col }, src);
  says('kep = 1\npast(0, 0)', /past reads back keep,/, 2, 1);
  says('keep = 1\nx + past2(0, 0)', /past2 reads back keep2,/, 2, 5);
  says('keep2 = 1\npast(0, 0)', /past reads back keep,/, 2, 1);
  // reading before the line that keeps is the normal way round, and so is keeping on the last line
  assert.doesNotThrow(() => compile('old = past(0, 0)\nkeep = old + 0.1\nkeep'));
  assert.doesNotThrow(() => compile('keep2 = past2(0, 0) + 0.1'));
  assert.doesNotThrow(() => compile('repeat 2\nkeep = past(i, 0)\nend\nx'));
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
