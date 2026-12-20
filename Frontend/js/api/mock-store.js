// Demo changes are kept for the browser tab, so they are still there on the next page.
export function readMock(key, fallback) {
  const value = sessionStorage.getItem(`demo-${key}`);
  return value ? JSON.parse(value) : fallback;
}

export function writeMock(key, value) {
  sessionStorage.setItem(`demo-${key}`, JSON.stringify(value));
}
