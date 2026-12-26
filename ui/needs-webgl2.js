// The one message for a browser that cannot draw the page at all.
export function needsWebGL2() {
  document.querySelector('splash-screen')?.remove();
  for (const el of document.body.children) el.inert = true;
  const note = document.createElement('p');
  note.className = 'ui-needs';
  note.setAttribute('role', 'alert');
  note.textContent = 'This page needs WebGL2.';
  document.body.append(note);
}
