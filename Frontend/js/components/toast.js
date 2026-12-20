const TOAST_DURATION_MS = 3500;

let toast;
let hideTimer;

export function showToast(text) {
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    document.body.append(toast);
  }
  toast.textContent = text;
  // The next frame, so the first toast slides in as well.
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => toast.classList.remove('is-visible'), TOAST_DURATION_MS);
}
