import { compile, FUNCTIONS, INPUTS } from './compile.js';
import { EXAMPLES } from './examples.js';
import { createDrafts } from './drafts.js';
import { decode, encode } from './link.js';
import { createPacer } from './pace.js';
import { createRenderer } from './render.js';
import { createStorage } from './storage.js';
import { needsWebGL2 } from '../ui/needs-webgl2.js';

const $ = (id) => document.getElementById(id);
const code = $('code');
const gutter = $('gutter');
const status = $('status');
const canvas = $('out');
let renderer;
try {
  renderer = createRenderer(canvas, () => update());
} catch (error) {
  needsWebGL2();
  throw error; // nothing below can work without it
}
const mouse = { x: 0, y: 0 };
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let time = 0;
let last = performance.now();
const pace = createPacer();
const CAPS = [
  [30, '30 fps', 'Cooler and quieter.'],
  [60, '60 fps', 'Smooth. The default.'],
  [0, 'No limit', 'As fast as your screen goes.'],
];
const storage = createStorage(() => localStorage);
const savedCap = Number(storage.getItem('quillet.fps') ?? 60);
let cap = CAPS.some(([value]) => value === savedCap) ? savedCap : 60;

const drafts = createDrafts(storage);

/** The shared program in the address if there is one, otherwise the first example. */
function openFromAddress() {
  if (!location.hash.startsWith('#c=')) return setCode(EXAMPLES.marble);
  try {
    setCode(decode(location.hash.slice(3)));
  } catch {
    setCode(EXAMPLES.marble);
    status.textContent = 'this link is damaged, showing an example instead';
    status.classList.add('error');
  }
}

function update() {
  const lines = code.value.split('\n').length;
  gutter.textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
  try {
    renderer.load(compile(code.value));
    status.textContent = 'ok';
    status.classList.remove('error');
  } catch (e) {
    // the last working picture stays on screen while you type
    status.textContent = e.line ? `line ${e.line}:${e.col}  ${e.message}` : e.message;
    status.classList.add('error');
  }
}

// a new program starts with a clean memory; editing one keeps it, so you can tweak a living thing
function setCode(text) {
  renderer.forget();
  time = 0;
  // forget where the pointer last was, so a new program starts untouched until it moves again
  Object.assign(mouse, { x: 0, y: 0 });
  code.value = text;
  drafts.open(text);
  update();
}

function togglePlay() {
  playing = !playing;
  $('play').textContent = playing ? 'Pause' : 'Play';
}

function restart() {
  time = 0;
  renderer.forget();
}

function savePng() {
  canvas.toBlob((blob) => {
    const link = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(blob),
      download: 'quillet.png',
    });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
}

async function copyLink() {
  history.replaceState(null, '', `#c=${encode(code.value)}`);
  try {
    await navigator.clipboard.writeText(location.href);
    status.textContent = 'link copied';
  } catch {
    status.textContent = 'the link is in your address bar';
  }
  status.classList.remove('error');
}

/** A link in the address is out of date once you type, and a reload would bring it back. */
function dropLink() {
  if (!location.hash.startsWith('#c=')) return;
  history.replaceState(null, '', location.pathname + location.search);
}

function setCap(value) {
  cap = value;
  storage.setItem('quillet.fps', value);
  $('fps').querySelector(':scope > button').textContent = `${CAPS.find(([v]) => v === value)[1]} ▾`;
  $('fps')
    .querySelectorAll('.ui-pop button')
    .forEach((b) => b.setAttribute('aria-pressed', Number(b.value) === value));
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!pace(now, cap)) return;
  // capped, so one slow frame cannot skip past anything a program does at the start
  if (playing) time += Math.min(Math.max(now - last, 0) / 1000, 0.05);
  last = now;
  renderer.draw({
    time,
    mouse,
    paper: document.documentElement.dataset.theme === 'light',
    running: playing,
    expected: cap ? 1000 / cap : 1000 / 60,
  });
}

for (const name of Object.keys(EXAMPLES)) {
  const button = Object.assign(document.createElement('button'), {
    className: 'btn',
    textContent: name,
    type: 'button',
  });
  button.addEventListener('click', () => setCode(EXAMPLES[name]));
  $('examples').querySelector('.ui-pop').append(button);
}

for (const [value, label, what] of CAPS) {
  const button = Object.assign(document.createElement('button'), {
    className: 'btn',
    textContent: label,
    type: 'button',
    value,
  });
  button.append(Object.assign(document.createElement('small'), { textContent: what }));
  button.addEventListener('click', () => setCap(value));
  $('fps').querySelector('.ui-pop').append(button);
}
setCap(cap);

const saved = [
  ['my last edit', drafts.latest],
  ['the edit before that', drafts.earlier],
].map(([label, read]) => {
  const button = Object.assign(document.createElement('button'), {
    className: 'btn',
    textContent: label,
    type: 'button',
  });
  button.addEventListener('click', () => setCode(read()));
  $('examples').querySelector('.ui-pop').append(button);
  return { button, read };
});
const showSaved = () =>
  saved.forEach(({ button, read }) => {
    button.hidden = read() === null;
  });
showSaved();

const row = (name, what) => {
  const item = document.createElement('div');
  item.append(Object.assign(document.createElement('code'), { textContent: name }), ` ${what}`);
  return item;
};
$('inputs').append(...Object.entries(INPUTS).map(([name, [, what]]) => row(name, what)));
$('functions').append(
  ...Object.entries(FUNCTIONS).map(([name, [n, , what]]) =>
    row(`${name}(${'abc'.slice(0, n).split('').join(', ')})`, what),
  ),
);

// only what you type is remembered. The page opens on an example,
// and your edits wait in the Examples menu
code.addEventListener('input', () => {
  dropLink();
  drafts.type(code.value);
  showSaved();
  update();
});
code.addEventListener('scroll', () => {
  gutter.scrollTop = code.scrollTop;
});
function follow(e) {
  const box = canvas.getBoundingClientRect();
  const half = Math.min(box.width, box.height) / 2;
  mouse.x = (e.clientX - box.left - box.width / 2) / half;
  mouse.y = (box.top + box.height / 2 - e.clientY) / half;
}
canvas.addEventListener('pointerdown', follow); // a tap never moves
canvas.addEventListener('pointermove', follow);
// iOS lays the keyboard over the page instead of resizing it, so take the height that is left
visualViewport?.addEventListener('resize', () => {
  if (visualViewport.scale > 1) return; // pinch zoom, not a keyboard
  document.body.style.height = `${visualViewport.height}px`;
  scrollTo(0, 0);
});
$('play').addEventListener('click', togglePlay);
$('restart').addEventListener('click', restart);
$('png').addEventListener('click', savePng);
$('link').addEventListener('click', copyLink);
$('commands').addEventListener('click', () => document.querySelector('command-palette').open());
addEventListener('hashchange', openFromAddress);

customElements.whenDefined('command-palette').then(() => {
  document.querySelector('command-palette').commands = () => [
    ...Object.keys(EXAMPLES).map((name) => ({
      title: name,
      group: 'example',
      run: () => setCode(EXAMPLES[name]),
    })),
    { title: playing ? 'Pause' : 'Play', group: 'time', run: togglePlay },
    { title: 'Restart', group: 'time', run: restart },
    ...CAPS.map(([value, label]) => ({
      title: label,
      group: 'frame rate',
      run: () => setCap(value),
    })),
    { title: 'Copy link', group: 'share', run: copyLink },
    { title: 'Save PNG', group: 'share', run: savePng },
    {
      title: 'Switch light or dark',
      group: 'view',
      run: () => document.querySelector('header theme-toggle').toggle(),
    },
  ];
});

if (!playing) $('play').textContent = 'Play';
openFromAddress();
requestAnimationFrame(frame);
