import { ReactNode } from 'react';

/** One line of a read-only state block of the back office: a label, and its value on the right. */
export const StateRow = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-start justify-between gap-4 border-t py-3 first:border-t-0">
    <span className="label">{label}</span>
    <div className="text-right body text-muted-foreground">{children}</div>
  </div>
);
