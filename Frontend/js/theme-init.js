// Loaded in the head of every page, so a saved light theme is applied before the page is drawn.
try {
  if (localStorage.getItem('theme') === 'light') {
    document.documentElement.dataset.theme = 'light';
  }
} catch {
  // The dark theme is used when the browser blocks storage.
}
