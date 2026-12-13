// Mouse and keyboard for Stormpeak. Clicks are resolved against the same
// rectangles render.js draws, converted from window pixels to the 1280x720
// stage. The handlers object (built in main.js) does the actual work.

import { FIELD } from './config.js';

/** Convert a pointer event to stage coordinates. */
function toStage(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
  const ox = (rect.width - FIELD.width * scale) / 2;
  const oy = (rect.height - FIELD.height * scale) / 2;
  return {
    x: (event.clientX - rect.left - ox) / scale,
    y: (event.clientY - rect.top - oy) / scale,
  };
}

/** Wire pointer + keyboard events to the game handlers. */
export function attachInput(canvas, handlers) {
  canvas.addEventListener('pointermove', (event) => {
    const p = toStage(canvas, event);
    handlers.hover(p.x, p.y);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toStage(canvas, event);
    handlers.click(p.x, p.y);
  });
  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key === 'Enter' || key === ' ') { handlers.confirm(); event.preventDefault(); }
    else if (key === 'e' || key === 'E') handlers.endTurn();
    else if (key === 'd' || key === 'D') handlers.toggleDeck();
    else if (key === 'Escape') handlers.back();
    else if (/^[1-8]$/.test(key)) handlers.cardKey(Number(key) - 1);
    else if (key === 'Tab') { handlers.cycleTarget(); event.preventDefault(); }
  });
}

/** Is the point inside the rectangle? */
export function inside(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
