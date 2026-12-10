import { ExternalLinkIcon } from 'lucide-react';
import { ReadTermsDocument, TermsDocumentVersion } from '@skeleton/core-api-models';
import { type TFunction, useTranslation } from '@skeleton/core-translations';
import { cn } from '@skeleton/core-utils';

/**
 * The name of a document the API lists, by key. Names only: the versions and the pages always come from the API
 * (`terms.documents`), never from here. A document the app does not know reads as its key.
 */
export const termsDocumentName = (t: TFunction, document: string): string => {
  switch (document) {
    case 'terms-of-service':
      return t('workspaces.terms.document.termsOfService');
    case 'dpa':
      return t('workspaces.terms.document.dpa');
    case 'privacy-policy':
      return t('workspaces.terms.document.privacyPolicy');
    default:
      return document;
  }
};

type ListIntl = Pick<ReturnType<typeof useTranslation>['intl'], 'formatList'>;

/**
 * The documents' names in a sentence, joined the way the active language joins a list: `Terms of Service, Data
 * Processing Agreement, and Privacy Policy`.
 */
export const joinTermsDocumentNames = (t: TFunction, intl: ListIntl, documents: { document: string }[]): string =>
  intl.formatList(
    documents.map(({ document }) => termsDocumentName(t, document)),
    { type: 'conjunction' },
  );

/** What the acceptance endpoint is sent back: the documents as they were shown. */
export const shownVersions = (documents: ReadTermsDocument[]): TermsDocumentVersion[] =>
  documents.map(({ document, version }) => ({ document, version }));

/** A short line of versions, for a list: `Terms of Service 1.3 · Data Processing Agreement 1.3 · …`. */
export const formatTermsVersions = (t: TFunction, documents: TermsDocumentVersion[] | null | undefined): string =>
  (documents ?? []).map(({ document, version }) => `${termsDocumentName(t, document)} ${version}`).join(' · ');

type TermsDocumentListProps = {
  documents: ReadTermsDocument[];
  className?: string;
};

/** The current documents, each with its version and a link to its page (a new tab). */
export const TermsDocumentList = ({ documents, className }: TermsDocumentListProps) => {
  const { t } = useTranslation();
  return (
    <ul className={cn('flex flex-col gap-2', className)}>
      {documents.map(({ document, version, url }) => (
        <li key={document} className="flex items-center justify-between gap-4 body">
          <span>
            {termsDocumentName(t, document)}{' '}
            <span className="text-muted-foreground">{t('workspaces.terms.document.version', { version })}</span>
          </span>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('workspaces.terms.document.readAria', { name: termsDocumentName(t, document) })}
            className="inline-flex shrink-0 items-center gap-1 underline underline-offset-2 hover:text-foreground"
          >
            {t('workspaces.terms.document.read')}
            <ExternalLinkIcon className="size-3.5" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
};
