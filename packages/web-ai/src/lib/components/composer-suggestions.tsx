import {useEffect, useRef, useState} from 'react';
import {cn} from '@skeleton/core-utils';
import {Button} from '@skeleton/web-components';

export interface ComposerSuggestion {
  /** What the chip reads. */
  label: string;
  /** What is sent when it's clicked, as if typed. */
  message: string;
}

/**
 * Short asks floating just above the composer, outside its frame (the quick actions on what is
 * selected): one row that scrolls sideways, faded on each side that has more to show, sent in one
 * click. 32px tall, body text.
 */
export function ComposerSuggestions({
  suggestions,
  onSelect,
  disabled = false,
  className,
}: {
  suggestions: ReadonlyArray<ComposerSuggestion>;
  onSelect: (message: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({before: false, after: false});

  const update = () => {
    const row = ref.current;
    if (!row) return;
    const before = row.scrollLeft > 1;
    const after = row.scrollLeft + row.clientWidth < row.scrollWidth - 1;
    setMore((current) => (current.before === before && current.after === after ? current : {before, after}));
  };
  // Its chips change with the selection: measured after every render, on scroll and on resize.
  useEffect(update);
  useEffect(() => {
    const row = ref.current;
    if (!row || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  const mask =
    more.before || more.after
      ? `linear-gradient(to right, ${more.before ? 'transparent' : 'black'}, black 15%, black 85%, ${more.after ? 'transparent' : 'black'})`
      : undefined;

  return (
    <div
      ref={ref}
      data-slot="ai-chat-composer-suggestions"
      onScroll={update}
      className={cn('flex gap-1.5 overflow-x-auto [scrollbar-width:none]', className)}
      style={mask ? {maskImage: mask, WebkitMaskImage: mask} : undefined}
    >
      {suggestions.map((suggestion) => (
        <Button
          key={suggestion.label}
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          className="h-8 shrink-0 rounded-full bg-background px-3 body shadow-sm"
          onClick={() => onSelect(suggestion.message)}
        >
          {suggestion.label}
        </Button>
      ))}
    </div>
  );
}
