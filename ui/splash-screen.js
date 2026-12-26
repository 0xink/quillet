// <splash-screen heading="name" source="#canvas">…</splash-screen>
// The heading is a window onto a live canvas: the art is drawn, then clipped to the letters.
// Children marked data-enter (or pressing Enter) close it with a shutter wipe and fire "enter".
class SplashScreen extends HTMLElement {
  connectedCallback() {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', this.getAttribute('heading'));
    this.prepend(canvas);
    this.addEventListener('click', (e) => {
      if (e.target.closest('[data-enter]')) this.enter();
    });
    this.onKey = (e) => {
      if (e.key === 'Enter' && !e.target.closest('button, input, dialog')) this.enter();
    };
    addEventListener('keydown', this.onKey);
    const draw = () => {
      if (!this.isConnected) return;
      this.frame = requestAnimationFrame(draw);
      this.paint(canvas);
    };
    this.frame = requestAnimationFrame(draw);
  }

  paint(canvas) {
    const art = document.querySelector(this.getAttribute('source'));
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const dpr = devicePixelRatio;
    if (!w || !art?.width) return;
    if (canvas.width !== Math.round(w * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const g = canvas.getContext('2d');
    const text = this.getAttribute('heading');
    const style = getComputedStyle(this);
    const dark = document.documentElement.dataset.theme !== 'light';
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.font = `800 100px ${style.fontFamily}`;
    const size = Math.min((100 * w * 0.96) / g.measureText(text).width, h * 0.9);
    g.font = `800 ${size}px ${style.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // source-atop keeps the letters' own opacity, so the backing must be solid
    g.fillStyle = style.backgroundColor;
    g.fillText(text, w / 2, h / 2);
    g.globalCompositeOperation = 'source-atop';
    const k = Math.max(w / art.width, h / art.height);
    const box = [(w - art.width * k) / 2, (h - art.height * k) / 2, art.width * k, art.height * k];
    g.drawImage(art, ...box);
    g.globalCompositeOperation = dark ? 'lighter' : 'multiply';
    // glyphs are thin: add 1px-offset copies to embolden them
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
    ])
      g.drawImage(art, box[0] + dx, box[1] + dy, box[2], box[3]);
    // "lighter"/"multiply" paint outside the letters too: cut back to the letter shapes
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = '#000';
    g.fillText(text, w / 2, h / 2);
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = style.color;
    g.lineWidth = 1;
    g.strokeText(text, w / 2, h / 2);
  }

  enter() {
    if (this.leaving) return;
    this.leaving = true;
    removeEventListener('keydown', this.onKey);
    this.dispatchEvent(new CustomEvent('enter', { bubbles: true }));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return this.remove();
    this.animate(
      { clipPath: ['inset(0 0)', 'inset(50% 0)'] },
      { duration: 650, easing: 'cubic-bezier(.8,0,.15,1)', fill: 'forwards' },
    ).finished.then(() => this.remove());
  }
}
customElements.define('splash-screen', SplashScreen);
