import {createContext, type ReactNode, useCallback, useContext, useMemo, useState} from 'react';
import {useTranslation} from '@skeleton/core-translations';
import {ConfirmDialog} from './confirm-dialog';

/** What a staff confirmation says: the action as a verb phrase ("Archive this project"), and its button. */
export type StaffActionPrompt = {
  /** Without the workspace or a question mark: "Archive this project" reads "Archive this project for Acme?". */
  action: string;
  confirmLabel: string;
  /** What happens once confirmed, when the action's name does not say it all. */
  description?: string;
  destructive?: boolean;
};

type StaffActing = {
  workspaceName: string;
  confirm: (prompt: StaffActionPrompt, run: () => void) => void;
};

const StaffActingContext = createContext<StaffActing | null>(null);

type Pending = { prompt: StaffActionPrompt; run: () => void };

/**
 * Staff acting on a customer's workspace from the back office: every customer action reused there
 * asks first, naming the workspace. The customer app mounts no provider: there, `useStaffActing()`
 * is null and every action runs as before.
 */
export function StaffActingProvider({workspaceName, children}: { workspaceName: string; children: ReactNode }) {
  const {t, tNode} = useTranslation();
  const [pending, setPending] = useState<Pending | null>(null);
  const confirm = useCallback((prompt: StaffActionPrompt, run: () => void) => setPending({prompt, run}), []);
  const value = useMemo(() => ({workspaceName, confirm}), [workspaceName, confirm]);

  return (
    <StaffActingContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={
          pending
            ? tNode('components.staffActing.title', {
                action: pending.prompt.action,
                workspace: workspaceName,
                em: (chunks: ReactNode) => <em>{chunks}</em>,
              })
            : ''
        }
        description={pending?.prompt.description ?? t('components.staffActing.description')}
        confirmLabel={pending?.prompt.confirmLabel ?? t('common.confirm')}
        destructive={pending?.prompt.destructive}
        onConfirm={() => {
          const run = pending?.run;
          setPending(null);
          run?.();
        }}
      />
    </StaffActingContext.Provider>
  );
}

/** The workspace staff act on, in the back office; null in the customer app. */
export function useStaffActing(): { workspaceName: string } | null {
  return useContext(StaffActingContext);
}

/**
 * Runs an action at once in the customer app; in the back office, once staff confirm it for the
 * workspace. For the actions that have no confirmation of their own (a modal already is one: it
 * shows {@link StaffActingNotice} instead).
 */
export function useConfirmStaffAction(): (prompt: StaffActionPrompt, run: () => void) => void {
  const staff = useContext(StaffActingContext);
  return useCallback(
    (prompt: StaffActionPrompt, run: () => void) => (staff ? staff.confirm(prompt, run) : run()),
    [staff],
  );
}

/** In a customer confirmation modal opened from the back office, the workspace it acts on; nothing in the customer app. */
export function StaffActingNotice() {
  const {tNode} = useTranslation();
  const staff = useContext(StaffActingContext);
  if (!staff) return null;
  return (
    <p className="body-sm rounded-md bg-amber-50 px-3 py-2 text-amber-900 dark:bg-amber-950 dark:text-amber-100">
      {tNode('components.staffActing.notice', {workspace: staff.workspaceName})}
    </p>
  );
}
