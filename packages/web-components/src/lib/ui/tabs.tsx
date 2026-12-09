'use client';

import * as React from 'react';
import { Tabs as TabsPrimitive } from 'radix-ui';
import { cn } from '@skeleton/core-utils';

function Tabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn('flex flex-col gap-2', className)}
      {...props}
    />
  );
}

/** Whether the list draws the active tab's surface itself (a sliding indicator), once it is placed. */
const TabsIndicatorContext = React.createContext(false);

type IndicatorBox = { x: number; y: number; width: number; height: number };

/**
 * The track. In light, set in what it sits on: `canvas`, the recessed level (neutral-150, on the
 * neutral-50 panels), and on a white surface — a dialog, a popover — one step lighter (`secondary`,
 * neutral-100). In dark, `muted` (neutral-800) on the neutral-900 pages and panels; on a raised
 * surface — a dialog, a popover, a floating bar such as the editor toolbar, all neutral-800 — `card`
 * (neutral-850), so it still shows.
 *
 * `indicator="sliding"`: the active tab's surface is one indicator that slides (and resizes) to the
 * tab chosen; it follows the tab's `data-state`, so it moves however the tab changes (click, keys,
 * a controlled value). Until it is measured, the active tab keeps its own surface.
 */
function TabsList({
  className,
  children,
  indicator = 'static',
  ref,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> & { indicator?: 'static' | 'sliding' }) {
  const sliding = indicator === 'sliding';
  // The list node as state, not a ref: the observers below are set up again whenever React attaches
  // a node (a remount, a hot reload), so they always watch the one on screen.
  const [list, setList] = React.useState<HTMLDivElement | null>(null);
  const [box, setBox] = React.useState<IndicatorBox | null>(null);
  // The indicator only moves once placed: its first position appears without sliding in.
  const [animate, setAnimate] = React.useState(false);

  const setRefs = React.useCallback(
    (node: HTMLDivElement | null) => {
      setList(node);
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  React.useEffect(() => {
    if (!sliding || !list) return;
    const measure = () => {
      const active = list.querySelector<HTMLElement>('[role="tab"][data-state="active"]');
      // Not laid out (a hidden list): the tab keeps its own surface until it is.
      const next = active?.offsetWidth
        ? { x: active.offsetLeft, y: active.offsetTop, width: active.offsetWidth, height: active.offsetHeight }
        : null;
      setBox((current) =>
        current && next && current.x === next.x && current.y === next.y && current.width === next.width && current.height === next.height
          ? current
          : next,
      );
    };
    measure();
    const stateChanges = new MutationObserver(measure);
    stateChanges.observe(list, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
    const resizes = new ResizeObserver(measure);
    resizes.observe(list);
    for (const tab of list.querySelectorAll('[role="tab"]')) resizes.observe(tab);
    const frame = requestAnimationFrame(() => setAnimate(true));
    return () => {
      stateChanges.disconnect();
      resizes.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [sliding, list]);

  return (
    <TabsIndicatorContext.Provider value={sliding && box !== null}>
      <TabsPrimitive.List
        ref={setRefs}
        data-slot="tabs-list"
        className={cn(
          'bg-canvas dark:bg-muted text-muted-foreground inline-flex h-9 w-fit items-center justify-center rounded-lg p-[3px]',
          'in-data-[slot=dialog-content]:bg-secondary in-data-[slot=popover-content]:bg-secondary',
          // On a dark raised surface (neutral-800, like `muted`): one step darker.
          'dark:in-data-[slot=dialog-content]:bg-card dark:in-data-[slot=popover-content]:bg-card dark:in-data-[slot=floating-bar]:bg-card dark:in-data-[slot=editor-toolbar]:bg-card',
          sliding && 'relative',
          className,
        )}
        {...props}
      >
        {sliding && box && (
          <span
            aria-hidden
            data-slot="tabs-indicator"
            className={cn(
              'pointer-events-none absolute top-0 left-0 rounded-md border border-transparent bg-card shadow-sm dark:border-input dark:bg-input/30',
              animate && 'transition-[transform,width,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
            )}
            style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.width, height: box.height }}
          />
        )}
        {children}
      </TabsPrimitive.List>
    </TabsIndicatorContext.Provider>
  );
}

/** The keys that move between or act on tabs: only they bring the ring back (not ⌘⇧4 for a screenshot). */
const NAVIGATION_KEYS = ['Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Enter', ' '];

/**
 * The focus ring shows from the keyboard only. Radix focuses a trigger itself on mousedown (Safari
 * doesn't focus clicked buttons), and Chrome can take that for a keyboard focus: after a click, the
 * ring stays off until a navigation key, or until the trigger loses focus.
 */
function TabsTrigger({
  className,
  onPointerDown,
  onMouseDown,
  onKeyDown,
  onBlur,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  const [pointerFocus, setPointerFocus] = React.useState(false);
  const indicatorShown = React.useContext(TabsIndicatorContext);
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      onPointerDown={(event) => {
        onPointerDown?.(event);
        setPointerFocus(true);
      }}
      // Radix focuses the trigger on mousedown: covered too when a pointerdown never reaches it.
      onMouseDown={(event) => {
        onMouseDown?.(event);
        setPointerFocus(true);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (NAVIGATION_KEYS.includes(event.key)) setPointerFocus(false);
      }}
      onBlur={(event) => {
        onBlur?.(event);
        setPointerFocus(false);
      }}
      className={cn(
        "data-[state=active]:text-foreground text-muted-foreground inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-2 py-1 label whitespace-nowrap transition-[color,box-shadow] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        // The active surface: the trigger's own, or the list's sliding indicator under it.
        indicatorShown
          ? 'relative'
          : 'data-[state=active]:bg-card data-[state=active]:shadow-sm dark:data-[state=active]:border-input dark:data-[state=active]:bg-input/30',
        pointerFocus
          ? 'focus-visible:outline-none'
          : 'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:outline-ring focus-visible:ring-[3px] focus-visible:outline-1',
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn('flex-1 outline-none', className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
