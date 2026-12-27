// Classic script for <head>: applies the saved theme before first paint, so there is no flash.
// Dark is the default.
document.documentElement.dataset.theme = 'dark';
try {
  if (localStorage.getItem('theme') === 'light') document.documentElement.dataset.theme = 'light';
} catch {
  // storage is blocked, so there is no saved theme to apply
}
