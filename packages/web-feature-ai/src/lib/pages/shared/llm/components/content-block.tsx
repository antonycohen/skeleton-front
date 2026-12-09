import { ReactNode, useState } from 'react';
import { ChevronRightIcon } from 'lucide-react';
import { useTranslation } from '@skeleton/core-translations';
import { cn } from '@skeleton/core-utils';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  CopyButton,
} from '@skeleton/web-components';
import { hasContent, toReadableJson } from '../llm-format';

type ContentBlockProps = {
  title: ReactNode;
  /** The text shown (and copied) as is. */
  content: string;
  /** Next to the title: a role, a size, a count. */
  meta?: ReactNode;
  defaultOpen?: boolean;
  className?: string;
};

/** A long text (prompt, message, JSON) behind a header that folds it, with a copy button. */
export function ContentBlock({ title, content, meta, defaultOpen = false, className }: ContentBlockProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn('rounded-lg border border-border-subtle', className)}
    >
      <div className="flex items-center gap-2 px-3 py-1.5">
        <CollapsibleTrigger className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left">
          <ChevronRightIcon
            className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')}
          />
          <span className="truncate label text-foreground">{title}</span>
          {meta && <span className="flex shrink-0 items-center gap-2 body-sm text-muted-foreground">{meta}</span>}
        </CollapsibleTrigger>
        {content && <CopyButton value={content} className="size-7" />}
      </div>
      <CollapsibleContent>
        <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap break-words border-t border-border-subtle bg-muted/40 px-3 py-2 font-mono body-sm text-foreground">
          {content || '—'}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
}

type FoldGroupProps = Omit<ContentBlockProps, 'content'> & { children: ReactNode };

/** A header that folds a group of blocks (a tool call's input and answer), looking like a `ContentBlock`. */
export function FoldGroup({ title, meta, defaultOpen = false, className, children }: FoldGroupProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Collapsible open={open} onOpenChange={setOpen} className={cn('rounded-lg border border-border-subtle', className)}>
      <CollapsibleTrigger className="flex w-full min-w-0 items-center gap-2 px-3 py-2.5 text-left">
        <ChevronRightIcon
          className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')}
        />
        <span className="truncate label text-foreground">{title}</span>
        {meta && <span className="flex shrink-0 items-center gap-2 body-sm text-muted-foreground">{meta}</span>}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex flex-col gap-2 border-t border-border-subtle p-3">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

type JsonBlockProps = Omit<ContentBlockProps, 'content'> & {
  value: unknown;
  /** Shown instead of the block when there is nothing to show. */
  emptyLabel?: string;
};

/** A JSON value (or a string that holds JSON), pretty-printed in a `ContentBlock`. */
export function JsonBlock({ value, emptyLabel, ...props }: JsonBlockProps) {
  const { t } = useTranslation();
  if (!hasContent(value)) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-dashed border-border-subtle px-3 py-2.5">
        <span className="label text-foreground">{props.title}</span>
        <span className="body-sm text-muted-foreground">{emptyLabel ?? t('common.none')}</span>
      </div>
    );
  }
  return <ContentBlock {...props} content={toReadableJson(value)} />;
}
