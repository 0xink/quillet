// Classic script for <head>: applies the saved theme before first paint, so there is no flash.
// Dark is the default.
document.documentElement.dataset.theme =
  localStorage.getItem('theme') === 'light' ? 'light' : 'dark';
