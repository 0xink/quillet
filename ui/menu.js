// <ui-menu label="Export">…buttons…</ui-menu>: a dropdown built on the native Popover API,
// which gives click-outside and Esc to close for free. Children keep their ids and listeners.
let count = 0;
class UiMenu extends HTMLElement {
  connectedCallback() {
    if (this.button) return;
    const pop = document.createElement('div');
    pop.id = `ui-menu-${++count}`;
    pop.className = 'ui-pop';
    pop.popover = 'auto';
    pop.append(...this.childNodes);
    this.button = document.createElement('button');
    this.button.type = 'button';
    this.button.className = 'btn';
    this.button.textContent = `${this.getAttribute('label')} ▾`;
    this.button.popoverTargetElement = pop;
    pop.addEventListener('toggle', (e) => {
      if (e.newState !== 'open') return;
      const r = this.button.getBoundingClientRect();
      pop.style.top = `${r.bottom + 4}px`;
      pop.style.left = `${Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8))}px`;
    });
    pop.addEventListener('click', (e) => {
      if (e.target.closest('button')) pop.hidePopover();
    });
    pop.addEventListener('change', () => pop.hidePopover());
    this.append(this.button, pop);
  }
}
customElements.define('ui-menu', UiMenu);
