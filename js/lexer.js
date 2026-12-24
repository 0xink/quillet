import { QuilletError } from './error.js';

const TOKEN = /(?<space>[ \t\r]+)|(?<comment>#[^\n]*)|(?<newline>\n)|(?<number>\d+(?:\.\d+)?|\.\d+)|(?<name>[A-Za-z_]\w*)|(?<op>[-+*/%^()=,<>])/y;

export function lex(source) {
  const tokens = [];
  let line = 1, lineStart = 0, at = 0;
  while (at < source.length) {
    TOKEN.lastIndex = at;
    const match = TOKEN.exec(source);
    const col = at - lineStart + 1;
    if (!match) throw new QuilletError(`I don't know the character "${source[at]}"`, line, col);
    const [type, text] = Object.entries(match.groups).find(([, v]) => v !== undefined);
    if (type !== 'space' && type !== 'comment') tokens.push({ type, text, line, col });
    at += text.length;
    if (type === 'newline') { line++; lineStart = at; }
  }
  tokens.push({ type: 'end', text: '', line, col: at - lineStart + 1 });
  return tokens;
}
