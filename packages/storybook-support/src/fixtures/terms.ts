import type { ReadOrganizationTerms, ReadTermsDocument, TermsDocumentVersion } from '@skeleton/core-api-models';
import { daysAgo, uuid } from './make';

const id = (n: number) => uuid(n, '7e000000');

/**
 * `terms.documents` as the API gives them. Story versions, never the real ones: the
 * backend's `app.legal` is their only source, and no app types them.
 */
export const termsDocuments: ReadTermsDocument[] = [
  { document: 'terms-of-service', version: '4.2', url: 'https://www.skeleton.example/legal/terms-of-service' },
  { document: 'dpa', version: '4.2', url: 'https://www.skeleton.example/legal/dpa' },
  { document: 'privacy-policy', version: '2031-03', url: 'https://www.skeleton.example/legal/privacy-policy' },
];

const current: TermsDocumentVersion[] = termsDocuments.map(({ document, version }) => ({ document, version }));
const previous: TermsDocumentVersion[] = [
  { document: 'terms-of-service', version: '4.1' },
  { document: 'dpa', version: '4.1' },
  { document: 'privacy-policy', version: '2030-09' },
];

/** The connected user of the stories (Camille Martin), and support. */
const camille = { id: uuid(1, '0b000000'), firstName: 'Camille', lastName: 'Martin', email: 'camille.martin@acme.io' };
const support = { id: id(90), firstName: 'Sam', lastName: 'Support', email: 'sam@skeleton.example' };

const base: ReadOrganizationTerms = {
  accepted: true,
  acceptedAt: daysAgo(30),
  promptHidden: false,
  canAccept: true,
  documents: termsDocuments,
  acceptances: null,
  exemption: null,
};

/** `terms` on a workspace, by state; `fields=id,terms` reads them (`organizationTermsHandler` for a story). */
export const organizationTerms = {
  /** Accepted: nobody is asked. Every workspace of the stories, unless a story says otherwise. */
  accepted: base,
  /** Not accepted, seen by one of its members (admin, editor or viewer): the prompt. */
  due: { ...base, accepted: false, acceptedAt: null },
  /** Not accepted, seen by someone who is not one of its members (back-office staff): the notice. */
  dueForNonMember: { ...base, accepted: false, acceptedAt: null, canAccept: false },
  /** Back office: accepted, with its history (an account erased since among them). */
  acceptedWithHistory: {
    ...base,
    canAccept: false,
    acceptances: [
      { id: id(1), acceptedAt: daysAgo(30), documents: current, userId: camille.id, user: camille },
      {
        id: id(2),
        acceptedAt: daysAgo(210),
        documents: previous,
        userId: id(91),
        user: { id: id(91), firstName: null, lastName: null, email: null },
      },
    ],
    exemption: null,
  },
  /** Back office, as staff see it (they cannot accept): never accepted, its members get the prompt. */
  notAccepted: { ...base, accepted: false, acceptedAt: null, canAccept: false, acceptances: [], exemption: null },
  /** Back office: exempted by support, its contract signed separately; nothing recorded as accepted. */
  exempted: {
    ...base,
    accepted: false,
    acceptedAt: null,
    promptHidden: true,
    canAccept: false,
    acceptances: [],
    exemption: { exempt: true, reason: 'MSA-2031-014, signed 02/10/2026', changedAt: daysAgo(5), changedById: support.id, changedBy: support },
  },
} satisfies Record<string, ReadOrganizationTerms>;
