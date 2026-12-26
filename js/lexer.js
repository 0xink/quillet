import { QuilletError } from './error.js';

const PATTERNS = {
  space: /[ \t\r]+/,
  comment: /#[^\n]*/,
  newline: /\n/,
  number: /\d+(?:\.\d+)?|\.\d+/,
  name: /[A-Za-z_]\w*/,
  op: /[-+*/%^()=,<>]/,
};
// one sticky pattern, with a named group for each kind of token
const TOKEN = new RegExp(
  Object.entries(PATTERNS)
    .map(([type, pattern]) => `(?<${type}>${pattern.source})`)
    .join('|'),
  'y',
);

export function lex(source) {
  const tokens = [];
  let line = 1;
  let lineStart = 0;
  let at = 0;
  while (at < source.length) {
    TOKEN.lastIndex = at;
    const match = TOKEN.exec(source);
    const col = at - lineStart + 1;
    if (!match) throw new QuilletError(`I don't know the character "${source[at]}"`, line, col);
    const [type, text] = Object.entries(match.groups).find(([, v]) => v !== undefined);
    if (type !== 'space' && type !== 'comment') tokens.push({ type, text, line, col });
    at += text.length;
    if (type === 'newline') {
      line++;
      lineStart = at;
    }
  }
  tokens.push({ type: 'end', text: '', line, col: at - lineStart + 1 });
  return tokens;
}
