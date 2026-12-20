const COUNT_DURATION_MS = 650;

function countUp(element, value) {
  const decimals = Number.isInteger(value) ? 0 : 1;
  const start = performance.now();

  function step(now) {
    const progress = Math.min(1, (now - start) / COUNT_DURATION_MS);
    element.textContent = (value * (1 - (1 - progress) ** 3)).toFixed(decimals);
    if (progress < 1) {
      requestAnimationFrame(step);
    }
  }
  requestAnimationFrame(step);
}

// Fills every [data-stat] element. Numbers count up once they are visible.
export function renderStats(root, stats) {
  const isMotionReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const observer = new IntersectionObserver(
    (entries) =>
      entries
        .filter(({ isIntersecting }) => isIntersecting)
        .forEach(({ target }) => {
          observer.unobserve(target);
          countUp(target, stats[target.dataset.stat]);
        }),
    { threshold: 0.5 },
  );

  root.querySelectorAll('[data-stat]').forEach((element) => {
    const value = stats[element.dataset.stat];
    element.textContent = value;
    if (Number.isFinite(value) && !isMotionReduced) {
      observer.observe(element);
    }
  });
}
