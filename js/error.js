// Every problem in a program is reported with where it is
// and, when possible, what was probably meant.
export class QuilletError extends Error {
  constructor(message, line, col) {
    super(message);
    this.line = line;
    this.col = col;
  }
}
