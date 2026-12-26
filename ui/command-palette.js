// <command-palette>: Ctrl/Cmd+K. Give it a function returning [{ title, group, run, number? }].
// Commands marked `number` take a trailing value, e.g. "glow 2.5".
// A modal <dialog> supplies the focus trap, backdrop and Esc.
class CommandPalette extends HTMLElement {
  commands = () => [];

  connectedCallback() {
    this.innerHTML = `<dialog class="ui-palette" aria-label="Command palette">
      <input type="text" placeholder="Type a command…" spellcheck="false" autocomplete="off"
             role="combobox" aria-expanded="true" aria-controls="ui-palette-list">
      <ul id="ui-palette-list" role="listbox"></ul></dialog>`;
    [this.dialog, this.input, this.list] = ['dialog', 'input', 'ul'].map((q) =>
      this.querySelector(q),
    );
    addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        this.dialog.open ? this.dialog.close() : this.open();
      }
    });
    this.input.addEventListener('input', () => this.filter());
    this.input.addEventListener('keydown', (e) => {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (step) {
        e.preventDefault();
        this.select(this.index + step);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.run(this.index);
      }
    });
    this.dialog.addEventListener('click', (e) => {
      if (e.target === this.dialog) this.dialog.close();
    });
  }

  open() {
    this.all = this.commands();
    this.input.value = '';
    this.dialog.showModal();
    this.filter();
  }

  filter() {
    const typed = this.input.value.toLowerCase();
    const [, text, num] = typed.match(/^(.*?)(?:(?:^|\s+)(-?\d*\.?\d+))?$/);
    const search = (query) => {
      const words = query.split(/\s+/).filter(Boolean);
      return this.all.filter((c) => {
        const hay = `${c.group} ${c.title}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      });
    };
    // trailing digits are a value if a command takes one, and otherwise part of a name
    const takingValue = num === undefined ? [] : search(text).filter((c) => c.number);
    this.value = takingValue.length ? Number(num) : undefined;
    this.shown = (takingValue.length ? takingValue : search(typed)).slice(0, 60);
    this.list.replaceChildren(
      ...this.shown.map((c, i) => {
        const li = document.createElement('li');
        li.id = `ui-cmd-${i}`;
        li.setAttribute('role', 'option');
        const group = document.createElement('span');
        group.textContent = c.group;
        li.append(
          c.title + (c.number && this.value !== undefined ? ` → ${this.value}` : ''),
          group,
        );
        li.addEventListener('pointermove', () => this.select(i));
        li.addEventListener('click', () => this.run(i));
        return li;
      }),
    );
    this.select(0);
  }

  select(i) {
    const n = this.shown.length;
    this.index = n ? (i + n) % n : 0;
    [...this.list.children].forEach((li, k) => li.setAttribute('aria-selected', k === this.index));
    this.list.children[this.index]?.scrollIntoView({ block: 'nearest' });
    this.input.setAttribute('aria-activedescendant', n ? `ui-cmd-${this.index}` : '');
  }

  run(i) {
    const c = this.shown[i];
    if (!c) return;
    this.dialog.close();
    c.run(this.value);
  }
}
customElements.define('command-palette', CommandPalette);
