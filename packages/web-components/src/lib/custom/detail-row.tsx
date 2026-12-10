import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@skeleton/core-utils';

/** A grid of read-only label/value rows (a run's header, an agent run's summary). */
export function DetailList({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn('grid gap-x-8 gap-y-3 md:grid-cols-2', className)}>{children}</dl>;
}

type DetailRowProps = {
  /** A string, or a term explained on hover. */
  label: ReactNode;
  /** `null` / `undefined` / `''` render as a dash. */
  children?: ReactNode;
  /** Makes the value a link (in-app). */
  linkTo?: string | null;
  mono?: boolean;
};

export function DetailRow({ label, children, linkTo, mono = false }: DetailRowProps) {
  const isEmpty = children == null || children === '';
  return (
    <div className="flex min-w-0 items-start justify-between gap-4 border-b border-border-subtle pb-2 body">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className={cn('min-w-0 break-words text-right label text-foreground', mono && 'font-mono body-sm')}>
        {isEmpty ? (
          <span className="text-muted-foreground">-</span>
        ) : linkTo ? (
          <Link to={linkTo} className="underline underline-offset-2">
            {children}
          </Link>
        ) : (
          children
        )}
      </dd>
    </div>
  );
}
