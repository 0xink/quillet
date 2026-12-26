// Remembers the last two things you typed,
// so starting on an example never writes over your own work.
export function createDrafts(store) {
  let opened = null;
  let untouched = true;
  return {
    latest: () => store.getItem('quillet.draft'),
    earlier: () => store.getItem('quillet.earlier'),
    /** Call when a program is loaded into the editor. */
    open(text) {
      opened = text;
      untouched = true;
    },
    /** Call on every keystroke. */
    type(text) {
      const last = store.getItem('quillet.draft');
      // the first keystroke on something else: set the previous work aside before replacing it
      if (untouched && last !== null && last !== opened) store.setItem('quillet.earlier', last);
      untouched = false;
      store.setItem('quillet.draft', text);
    },
  };
}
