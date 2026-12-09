/** Whether the person asked for less motion (false where it can't be read, e.g. jsdom). */
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A reflection passing once over an element's border, from its top-left corner to its bottom-right
 * one, along its top and bottom at once: the Toaster's (`ui/sonner.tsx`: a diagonal band of colour
 * between two transparent ends, on a ring the border's width, slid left to right), in the primary
 * colour itself rather than 20% of a tone (a light field, not a dark toast). Eased in and out from just
 * before one corner to just past the other: it sets off and lands slowly on them. Nothing with reduced
 * motion. Returns what removes it.
 */
export function reflectBorder(frame: HTMLElement): () => void {
  if (prefersReducedMotion() || typeof frame.animate !== 'function') return () => undefined;
  if (getComputedStyle(frame).position === 'static') frame.style.position = 'relative';
  const { width, height } = frame.getBoundingClientRect();
  const sheen = document.createElement('span');
  sheen.setAttribute('aria-hidden', 'true');
  Object.assign(sheen.style, {
    position: 'absolute',
    inset: '-1px',
    padding: '1px',
    borderRadius: 'inherit',
    pointerEvents: 'none',
    backgroundImage: 'linear-gradient(135deg, transparent 0 44%, var(--color-primary) 50%, transparent 56% 100%)',
    // 200% slid by the field's width and height, so the easing is spent on the field itself rather than
    // off it (the toast's 300% start and end lie outside it).
    backgroundSize: '200% 100%',
    backgroundRepeat: 'no-repeat',
  });
  // Only the ring shows: the content box cut out of the border box.
  sheen.style.setProperty('mask-image', 'linear-gradient(#000 0 0), linear-gradient(#000 0 0)');
  sheen.style.setProperty('mask-clip', 'content-box, border-box');
  sheen.style.setProperty('mask-composite', 'exclude');
  frame.appendChild(sheen);
  // The band's middle line crosses the background's centre: it touches the top-left corner with the
  // background offset by the width and half the height to the left, the bottom-right one by half the
  // height to the right; its own half width before and after, so it comes in and goes out whole.
  const margin = 0.06 * (2 * width + height);
  const run = sheen.animate(
    [{ backgroundPosition: `${-width - height / 2 - margin}px 0` }, { backgroundPosition: `${height / 2 + margin}px 0` }],
    { duration: 1100, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
  );
  const remove = () => {
    run.cancel();
    sheen.remove();
  };
  run.onfinish = remove;
  return remove;
}
