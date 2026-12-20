// Soft background light that follows the pointer.
export function createAmbientLight() {
  const light = document.createElement('div');
  light.className = 'ambient';
  document.body.prepend(light);

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  document.addEventListener(
    'pointermove',
    ({ clientX, clientY }) => {
      const x = (clientX / window.innerWidth - 0.5) * 8;
      const y = (clientY / window.innerHeight - 0.5) * 8;
      light.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    },
    { passive: true },
  );
}
