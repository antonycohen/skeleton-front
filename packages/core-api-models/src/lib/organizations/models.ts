import * as z from 'zod';
import { readImageSchema, updateImageSchema } from '../images';
import { readSubscriptionSchema } from '../subscriptions';
import { readQuotaSchema } from '../quotas';

// Enums
export const organizationType = z.enum(['individual', 'business']);
export type OrganizationType = z.infer<typeof organizationType>;
export const organizationStatus = z.enum(['deleted', 'active']);

// 1. Reference schema with label field (for dropdowns, selects, links)
export const readOrganizationRefSchema = z.object({
  id: z.uuid(),
  name: z.string(),
});
export type ReadOrganizationRef = z.infer<typeof readOrganizationRefSchema>;

// 2. Minimal reference schema (for foreign keys)
export const organizationRefSchema = z.object({
  id: z.uuid(),
});
export type OrganizationRef = z.infer<typeof organizationRefSchema>;

export const ssoWorkspaceStatusEnum = z.enum(['none', 'draft', 'tested', 'enabled', 'enforced']);
export type SsoWorkspaceStatus = z.infer<typeof ssoWorkspaceStatusEnum>;

export const scimWorkspaceStatusEnum = z.enum(['disabled', 'enabled']);
export type ScimWorkspaceStatus = z.infer<typeof scimWorkspaceStatusEnum>;

// Terms acceptance. The documents, their versions and their pages come from the API
// (`app.legal` on the backend): the apps never type a version. Documents are lists of
// `{ document, version }` rather than maps keyed by document, so that the client's key re-casing never
// turns `terms-of-service` into another key on the way back.

// A current document: `terms-of-service`, `dpa` or `privacy-policy` (the API decides the list).
export const readTermsDocumentSchema = z.object({
  document: z.string(),
  version: z.string(),
  url: z.string(),
});
export type ReadTermsDocument = z.infer<typeof readTermsDocumentSchema>;

// A version of a document, as accepted or as shown.
export const termsDocumentVersionSchema = z.object({
  document: z.string(),
  version: z.string(),
});
export type TermsDocumentVersion = z.infer<typeof termsDocumentVersionSchema>;

// The account behind an acceptance or an exemption: names and e-mail are null once it is erased, and
// the whole user is null if the account no longer exists. Inline, not the users' schema: the
// organization models sit in an import cycle.
export const readTermsUserSchema = z.object({
  id: z.uuid().nullable(),
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
  email: z.string().nullish(),
});
export type ReadTermsUser = z.infer<typeof readTermsUserSchema>;

export const readTermsAcceptanceSchema = z.object({
  id: z.uuid().nullable(),
  acceptedAt: z.iso.datetime().nullable(),
  documents: z.array(termsDocumentVersionSchema).nullable(),
  userId: z.uuid().nullable(),
  user: readTermsUserSchema.nullable(),
});
export type ReadTermsAcceptance = z.infer<typeof readTermsAcceptanceSchema>;

// The latest change of the workspace's exemption from the prompt, set or cleared by back-office staff.
export const readTermsExemptionSchema = z.object({
  exempt: z.boolean(),
  reason: z.string().nullable(),
  changedAt: z.iso.datetime().nullable(),
  changedById: z.uuid().nullable(),
  changedBy: readTermsUserSchema.nullable(),
});
export type ReadTermsExemption = z.infer<typeof readTermsExemptionSchema>;

// `terms` on the organization. The app asks a member, whatever their role (`canAccept`), to accept when
// `accepted` and `promptHidden` are both false, and tells who is not a member (back-office staff) that one
// must. `acceptances` and `exemption` are for back-office staff only: null for anyone else.
export const readOrganizationTermsSchema = z.object({
  accepted: z.boolean(),
  acceptedAt: z.iso.datetime().nullable(),
  promptHidden: z.boolean(),
  canAccept: z.boolean(),
  documents: z.array(readTermsDocumentSchema),
  acceptances: z.array(readTermsAcceptanceSchema).nullable(),
  exemption: readTermsExemptionSchema.nullable(),
});
export type ReadOrganizationTerms = z.infer<typeof readOrganizationTermsSchema>;

// `POST /organizations/{id}/terms-acceptance`: the documents shown, as `terms.documents` gave them.
// 409 when they are no longer the current ones.
export const acceptOrganizationTermsSchema = z.object({
  documents: z.array(termsDocumentVersionSchema).min(1),
});
export type AcceptOrganizationTerms = z.infer<typeof acceptOrganizationTermsSchema>;

// `PUT /organizations/{id}/terms-exemption`, back office only.
export const updateOrganizationTermsExemptionSchema = z.object({
  exempt: z.boolean(),
  reason: z.string().max(500, 'validation.terms.reasonTooLong').nullish(),
});
export type UpdateOrganizationTermsExemption = z.infer<typeof updateOrganizationTermsExemptionSchema>;

// 3. Read schema - all properties nullable (API response)
export const readOrganizationSchema = z.object({
  id: z.uuid().nullable(),
  name: z.string().nullable(),
  domain: z.string().nullable(),
  type: organizationType.nullable(),
  status: organizationStatus.nullable(),
  // In one user's list of workspaces (GET /users/{id}/organizations) only: that user's role in it.
  memberRole: z.enum(['admin', 'editor', 'viewer']).nullable().optional(),
  // Every member must have two-factor authentication. Read-only here: it is switched through
  // `POST` / `DELETE /organizations/{id}/mfa-requirement`, never through PUT/PATCH.
  mfaRequired: z.boolean().nullable(),
  // The workspace may configure enterprise single sign-on. Read-only like `mfaRequired`: it is
  // switched from the back office through `/organizations/{id}/sso-availability`.
  ssoAvailable: z.boolean().nullable(),
  // The workspace refused that its LLM runs be used to learn (prompt improvement). Read-only like
  // `ssoAvailable`: switched from the back office through `/organizations/{id}/llm-learning-opt-out`.
  // The runs are still recorded.
  llmLearningOptOut: z.boolean().nullable(),
  // Where the workspace stands with single sign-on, for every member to see: `none` without a
  // connection, else the connection's lifecycle. The connection itself is admin-only.
  ssoStatus: ssoWorkspaceStatusEnum.nullable(),
  // Whether the workspace's directory manages its members over SCIM, for every member to see: the
  // switch as stored. The SCIM settings themselves (base URL, tokens) are admin-only.
  scimStatus: scimWorkspaceStatusEnum.nullable(),
  createdAt: z.iso.datetime().nullable(),
  updatedAt: z.iso.datetime().nullable(),
  deleteAt: z.iso.datetime().nullable(),
  statistics: z
    .object({
      activeMembersCount: z.number().nullable(),
    })
    .nullable(),
  logo: z.object(readImageSchema).nullable(),
  subscription: z.lazy(() => readSubscriptionSchema).nullable(),
  // Where the workspace stands with the Terms of Service, the DPA and the Privacy Policy. Not a
  // default field: ask for it. nullish: older backends don't know it (and answer a GET asking for it
  // with a 400).
  terms: readOrganizationTermsSchema.nullish(),
  quotas: z.lazy(() => z.array(readQuotaSchema)).nullable(),
  activeQuotas: z.lazy(() => z.array(readQuotaSchema)).nullable(),
});
export type ReadOrganization = z.infer<typeof readOrganizationSchema>;

// 4. Create schema - based on DTO serialization groups
export const createOrganizationSchema = z.object({
  name: z.string().min(1, 'validation.common.nameRequired'),
  type: organizationType,
  logo: updateImageSchema.nullable().optional(),
});
export type CreateOrganization = z.infer<typeof createOrganizationSchema>;

// Domain validation regex: matches valid domain names like "example.com", "sub.example.co.uk"
const domainRegex =
  /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

// 5. Update schema - based on DTO serialization groups
export const updateOrganizationSchema = z.object({
  name: z.string().min(1, 'validation.common.nameRequired').nullish().optional(),
  domain: z
    .string()
    .min(1, 'validation.organization.domainRequired')
    .regex(domainRegex, 'validation.organization.domainInvalid')
    .nullish()
    .optional(),
});

export type UpdateOrganization = z.infer<typeof updateOrganizationSchema>;

// Legacy export for backward compatibility
export const organizationSchema = readOrganizationSchema;
export type Organization = ReadOrganization;
