import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../js/parser.js';

// writes a tree back out with every bracket, to show how it grouped
function show(n) {
  switch (n.kind) {
    case 'number':
      return String(n.value);
    case 'name':
      return n.name;
    case 'negate':
      return `(-${show(n.value)})`;
    case 'call':
      return `${n.name}(${n.args.map(show).join(', ')})`;
    default:
      return `(${show(n.left)} ${n.op} ${show(n.right)})`;
  }
}
const grouped = (src) => show(parse(src)[0].value);

test('operators bind in the usual order', () => {
  assert.equal(grouped('1 + 2 * 3'), '(1 + (2 * 3))');
  assert.equal(grouped('8 - 4 - 2'), '((8 - 4) - 2)');
  assert.equal(grouped('2^3^2'), '(2 ^ (3 ^ 2))');
  assert.equal(grouped('-x^2'), '(-(x ^ 2))');
  assert.equal(grouped('-x * 2'), '((-x) * 2)');
});

test('assignments, comments and blank lines', () => {
  const program = parse('# hi\n\na = sin(t)  # wobble\na * .5\n');
  assert.deepEqual(
    program.map((s) => s.name),
    ['a', null],
  );
  assert.equal(program[1].line, 4);
});

test('an input is needed after every comma', () => {
  assert.equal(grouped('max(x, y)'), 'max(x, y)');
  const found = /Expected a number or a name, found "\)"/;
  assert.throws(() => parse('max(x, y,)'), { message: found, line: 1, col: 10 });
  assert.throws(() => parse('sin(x,)'), { message: found, line: 1, col: 7 });
});

test('nothing else goes on the line with repeat', () => {
  const [loop] = parse('repeat 3 # three times\nn = 1\nend\nn');
  assert.equal(loop.count, 3);
  assert.equal(loop.body.length, 1);
  assert.throws(() => parse('repeat 3 n = 1\nend\nx'), {
    message: /line to end here, found "n"/,
    line: 1,
    col: 10,
  });
});

test('errors say where they are', () => {
  assert.throws(() => parse('1 +\n'), { message: /found the end of the line/, line: 1, col: 4 });
  assert.throws(() => parse('x = 1\nsin(x'), { message: /after the inputs of sin/, line: 2 });
  assert.throws(() => parse('a $ b'), { message: /don't know the character/, col: 3 });
  assert.throws(() => parse('1 2'), { message: /line to end/ });
  assert.throws(() => parse('('.repeat(5000)), { message: /too deeply/ });
});
