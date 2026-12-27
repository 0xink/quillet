// <theme-toggle>: self-contained light/dark switch.
// The new theme spreads in a circle from the button.
const root = document.documentElement;

class ThemeToggle extends HTMLElement {
  connectedCallback() {
    const shadow = this.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        button {
          display: grid;
          place-items: center;
          width: 26px;
          height: 26px;
          padding: 0;
          cursor: pointer;
          background: transparent;
          color: var(--text);
          border: 1px solid var(--line);
        }
        button:hover {
          border-color: var(--text);
        }
        button:focus-visible {
          outline: 1px solid var(--text);
          outline-offset: 2px;
        }
        svg {
          width: 14px;
          height: 14px;
          /* set in tokens.css: Firefox has no :host-context to read the theme from in here */
          rotate: var(--theme-turn, 0deg);
          transition: rotate 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
        }
      </style>
      <button type="button" aria-label="Switch between dark and light">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor"/>
          <path d="M8 1.5a6.5 6.5 0 0 1 0 13z" fill="currentColor"/>
        </svg>
      </button>`;
    shadow.querySelector('button').addEventListener('click', () => this.toggle());
  }

  toggle() {
    const apply = () => {
      root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem('theme', root.dataset.theme);
      } catch {
        // storage is blocked or full: the theme still changes, it just is not remembered
      }
    };
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return apply();
    const { left, top, width, height } = this.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(() =>
      root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        {
          duration: 550,
          easing: 'cubic-bezier(.7,0,.2,1)',
          pseudoElement: '::view-transition-new(root)',
        },
      ),
    );
  }
}
customElements.define('theme-toggle', ThemeToggle);
