import { useCallback, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from '@skeleton/core-translations';

/**
 * A resizable column's width (`meta.resizable`): its default, then what the user dragged it to, in pixels.
 * Kept for the page's lifetime only.
 */
export function useColumnWidths() {
  const [widths, setWidths] = useState<Record<string, number>>({});
  const setWidth = useCallback((id: string, width: number) => setWidths((current) => ({ ...current, [id]: width })), []);
  return { widths, setWidth };
}

/** The style a resizable column's header and cells take: one width, the text truncated inside it. */
export const columnWidthStyle = (width: number): CSSProperties => ({ width, minWidth: width, maxWidth: width });

const KEY_STEP = 16;

/**
 * The handle on a resizable column's header, its right edge: drag it, or focus it and use the arrow keys. Above
 * the sort button, which covers the whole header cell.
 */
export function ColumnResizeHandle(props: {
  label: string;
  width: number;
  minWidth: number;
  onWidthChange: (width: number) => void;
}) {
  const { t } = useTranslation();
  const { width, minWidth, onWidthChange } = props;
  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const move = (moveEvent: globalThis.PointerEvent) =>
      onWidthChange(Math.max(minWidth, Math.round(width + moveEvent.clientX - startX)));
    const up = () => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', up);
      target.removeEventListener('pointercancel', up);
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', up);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    onWidthChange(Math.max(minWidth, width + (event.key === 'ArrowRight' ? KEY_STEP : -KEY_STEP)));
  };
  return (
    <span
      role="separator"
      aria-orientation="vertical"
      aria-label={t('collection.columnResize.handle', { column: props.label })}
      aria-valuenow={width}
      aria-valuemin={minWidth}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={onKeyDown}
      className="absolute top-0 right-0 z-10 h-full w-2 cursor-col-resize touch-none select-none after:absolute after:top-1/4 after:right-0.5 after:h-1/2 after:w-px after:bg-border hover:after:bg-foreground/40 focus-visible:outline-none focus-visible:after:bg-ring"
    />
  );
}
