const INTRO_DURATION_MS = 2800;
const FADE_DURATION_MS = 500;

function wasSeen() {
  try {
    const seen = sessionStorage.getItem('intro-seen');
    sessionStorage.setItem('intro-seen', '1');
    return Boolean(seen);
  } catch {
    // Skipped when the browser blocks storage, so it does not play on every visit.
    return true;
  }
}

// Plays once per browser session.
export function showIntro() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || wasSeen()) {
    return;
  }

  const intro = document.createElement('div');
  intro.className = 'intro';
  intro.innerHTML = `
    <div class="intro__lines"></div>
    <div class="intro__title">Neighborhoodly<span>.</span></div>
    <button class="intro__skip" type="button">Skip</button>
  `;

  function close() {
    intro.classList.add('intro--out');
    setTimeout(() => intro.remove(), FADE_DURATION_MS);
  }

  intro.querySelector('.intro__skip').addEventListener('click', close);
  setTimeout(close, INTRO_DURATION_MS);
  document.body.append(intro);
}
