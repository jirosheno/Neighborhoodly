const GAP = 8;

let tooltip;
let activeTarget;

function createTooltip() {
  const element = document.createElement('div');
  element.className = 'chart-tooltip';
  element.setAttribute('aria-hidden', 'true');
  element.append(document.createElement('strong'), document.createElement('span'));
  document.body.append(element);
  return element;
}

// Above the mark when there is room, otherwise below it.
function place() {
  if (!activeTarget) {
    return;
  }
  const mark = activeTarget.getBoundingClientRect();
  const { width, height } = tooltip.getBoundingClientRect();
  const left = mark.left + (mark.width - width) / 2;
  const fitsAbove = mark.top - height - GAP > 0;
  tooltip.style.left = `${Math.max(GAP, Math.min(left, window.innerWidth - width - GAP))}px`;
  tooltip.style.top = `${fitsAbove ? mark.top - height - GAP : mark.bottom + GAP}px`;
}

function show(target, { value, text }) {
  tooltip ??= createTooltip();
  tooltip.querySelector('strong').textContent = value;
  tooltip.querySelector('span').textContent = text;
  tooltip.hidden = false;
  activeTarget = target;
  place();
}

function hide() {
  if (tooltip) {
    tooltip.hidden = true;
  }
  activeTarget = undefined;
}

// Shows the same details on hover and on keyboard focus.
export function attachTooltip(target, content) {
  target.tabIndex = 0;
  target.addEventListener('pointerenter', () => show(target, content));
  target.addEventListener('focus', () => show(target, content));
  target.addEventListener('pointerleave', hide);
  target.addEventListener('blur', hide);
}

// Moving the focus to a mark outside the screen scrolls the page.
window.addEventListener('scroll', place, { passive: true });
