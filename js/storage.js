// The browser's storage, made safe to rely on. It can be blocked, which throws as soon as it is
// touched, or full, which throws on writing. Either way, values then last until the page closes.
export function createStorage(open) {
  const unsaved = new Map();
  return {
    getItem(key) {
      if (unsaved.has(key)) return unsaved.get(key);
      try {
        return open().getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        open().setItem(key, value);
        unsaved.delete(key);
      } catch {
        unsaved.set(key, String(value));
      }
    },
  };
}
