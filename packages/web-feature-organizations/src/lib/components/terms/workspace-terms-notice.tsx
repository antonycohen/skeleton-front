import { useState } from 'react';
import { InfoIcon, XIcon } from 'lucide-react';
import { useGetOrganizationTerms } from '@skeleton/core-api';
import { ReadTermsDocument } from '@skeleton/core-api-models';
import { Button } from '@skeleton/web-components';
import { useConnectedUser } from '@skeleton/core-store-session';
import { useGetCurrentWorkspaceId } from '@skeleton/core-workspace';
import { useTranslation } from '@skeleton/core-translations';
import { isTermsAcceptanceDue } from './workspace-terms-gate';
import { joinTermsDocumentNames } from './terms-documents';

const STORAGE_PREFIX = 'skeleton:terms-notice-dismissed:';

/** The versions the notice was about: a new version of any document shows it again. */
const versionsFingerprint = (documents: ReadTermsDocument[]) =>
  documents.map(({ document, version }) => `${document}=${version}`).join('|');

/**
 * Per person and workspace: on a browser shared by two members, the one who dismissed it is the only
 * one who no longer sees it. A convenience only: storage may be unavailable (private window, blocked
 * site data), and without a known user nothing is kept.
 */
const storageKey = (userId: string, organizationId: string) => `${STORAGE_PREFIX}${userId}:${organizationId}`;

const readDismissed = (userId: string | undefined, organizationId: string): string | null => {
  if (!userId) {
    return null;
  }
  try {
    return window.localStorage.getItem(storageKey(userId, organizationId));
  } catch {
    return null;
  }
};

const writeDismissed = (userId: string | undefined, organizationId: string, fingerprint: string) => {
  if (!userId) {
    return;
  }
  try {
    window.localStorage.setItem(storageKey(userId, organizationId), fingerprint);
  } catch {
    // The notice is dismissed for this visit only
  }
};

/**
 * Tells someone who cannot accept the terms that a member of the workspace must: every member gets the
 * prompt, so this is for who looks at a workspace without being one of its members (back-office staff). Informative only: they keep working, and they may dismiss it, for themselves, until
 * the versions change. Nothing shows while the workspace's `terms` load, once accepted, or for an
 * exempted workspace.
 */
export const WorkspaceTermsNotice = () => {
  const { t, intl } = useTranslation();
  const organizationId = useGetCurrentWorkspaceId();
  const userId = useConnectedUser()?.id ?? undefined;
  const { data } = useGetOrganizationTerms(organizationId);
  const terms = data?.id === organizationId ? data.terms : null;
  const [dismissedNow, setDismissedNow] = useState<string | null>(null);

  if (!isTermsAcceptanceDue(terms) || terms.canAccept) {
    return null;
  }

  const fingerprint = versionsFingerprint(terms.documents);
  const dismissal = `${userId}|${organizationId}|${fingerprint}`;
  if (dismissedNow === dismissal || readDismissed(userId, organizationId) === fingerprint) {
    return null;
  }

  const dismiss = () => {
    writeDismissed(userId, organizationId, fingerprint);
    setDismissedNow(dismissal);
  };

  return (
    <div
      role="status"
      className="flex items-center justify-between gap-4 border-b border-warning-border bg-warning-surface px-4 py-2 body text-warning-on-surface"
    >
      <div className="flex items-center gap-2">
        <InfoIcon className="size-4 shrink-0" />
        <span>{t('workspaces.terms.notice.text', { documents: joinTermsDocumentNames(t, intl, terms.documents) })}</span>
      </div>
      <Button type="button" variant="ghost" size="icon" onClick={dismiss} aria-label={t('workspaces.terms.notice.dismiss')}>
        <XIcon className="size-4" />
      </Button>
    </div>
  );
};
