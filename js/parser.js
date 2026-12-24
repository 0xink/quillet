// A Pratt parser: each operator has a binding power, and higher powers grab their neighbours first.
import { QuilletError } from './error.js';
import { lex } from './lexer.js';

const POWER = { '<': 1, '>': 1, '+': 2, '-': 2, '*': 3, '/': 3, '%': 3, '^': 5 };
const UNARY = 4; // binds tighter than * but looser than ^, so -x^2 is -(x^2)
const MAX_DEPTH = 100;

/** Source text to a list of statements: { name, value } assignments and one final bare expression. */
export function parse(source) {
  const tokens = lex(source);
  let at = 0, depth = 0;
  const peek = (ahead = 0) => tokens[at + ahead];
  const next = () => tokens[at++];
  const fail = (message, token = peek()) => { throw new QuilletError(message, token.line, token.col); };
  const describe = (token) => ({ end: 'the end of the program', newline: 'the end of the line' }[token.type] ?? `"${token.text}"`);
  const expect = (text, why) => (peek().text === text ? next() : fail(`Expected "${text}" ${why}, found ${describe(peek())}`));

  function expression(min = 0) {
    if (++depth > MAX_DEPTH) fail('This line is nested too deeply');
    let left = prefix();
    while (POWER[peek().text] > min) {
      const op = next();
      // ^ groups to the right: 2^3^2 is 2^(3^2)
      const right = expression(op.text === '^' ? POWER['^'] - 1 : POWER[op.text]);
      left = { kind: 'binary', op: op.text, left, right, line: op.line, col: op.col };
    }
    depth--;
    return left;
  }

  function prefix() {
    const token = next();
    const { line, col } = token;
    if (token.type === 'number') return { kind: 'number', value: Number(token.text), line, col };
    if (token.text === '-') return { kind: 'negate', value: expression(UNARY), line, col };
    if (token.text === '(') {
      const inside = expression();
      expect(')', 'to close the bracket');
      return inside;
    }
    if (token.type !== 'name') fail(`Expected a number or a name, found ${describe(token)}`, token);
    if (peek().text !== '(') return { kind: 'name', name: token.text, line, col };
    next();
    const args = [];
    while (peek().text !== ')') {
      args.push(expression());
      if (peek().text !== ',') break;
      next();
    }
    expect(')', `after the inputs of ${token.text}`);
    return { kind: 'call', name: token.text, args, line, col };
  }

  const statements = [];
  while (peek().type !== 'end') {
    if (peek().type === 'newline') { next(); continue; }
    const { line, col } = peek();
    const name = peek().type === 'name' && peek(1).text === '=' ? next().text : null;
    if (name) next();
    statements.push({ name, value: expression(), line, col });
    if (peek().type !== 'end' && peek().type !== 'newline') fail(`Expected the line to end here, found ${describe(peek())}`);
  }
  return statements;
}
