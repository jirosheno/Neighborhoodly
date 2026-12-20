// Loaded in the head of every page, so the saved theme and language are applied before the page is drawn.
try {
  if (localStorage.getItem('theme') === 'light') {
    document.documentElement.dataset.theme = 'light';
  }
  if (localStorage.getItem('language') === 'tr') {
    document.documentElement.lang = 'tr';
    // Hides the English texts until main.js has translated them. The limit is for pages whose scripts fail.
    document.documentElement.dataset.translating = '';
    setTimeout(() => delete document.documentElement.dataset.translating, 3000);
  }
} catch {
  // The dark theme and English are used when the browser blocks storage.
}
