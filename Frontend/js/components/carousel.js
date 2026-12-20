const SLIDE_DURATION_MS = 5500;

export function startCarousel(carousel) {
  const slides = [...carousel.querySelectorAll('.hero-slide')];
  if (slides.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  let active = 0;
  setInterval(() => {
    slides[active].classList.remove('is-active');
    active = (active + 1) % slides.length;
    slides[active].classList.add('is-active');
  }, SLIDE_DURATION_MS);
}
