import { z } from 'zod';

/**
 * What a back-office search hit is (`GET /api/v1/admin/search`). Workspaces and users are searched by
 * name; every kind is found by its id.
 */
export const adminSearchKindSchema = z.enum([
  'workspace',
  'user',
  'job',
  'llm_run',
  'agent_run',
]);
export type AdminSearchKind = z.infer<typeof adminSearchKindSchema>;

/** One record found, with what the palette shows (title, subtitle) and what it needs to open it. */
export const readAdminSearchHitSchema = z.object({
  kind: adminSearchKindSchema,
  id: z.string(),
  title: z.string().nullish(),
  subtitle: z.string().nullish(),
  organizationId: z.string().nullish(),
  organizationName: z.string().nullish(),
});
export type ReadAdminSearchHit = z.infer<typeof readAdminSearchHitSchema>;

/** `exactId`: the text was an id, and the hits hold exactly it (usually one), whatever their kind. */
export const readAdminSearchResultSchema = z.object({
  exactId: z.boolean(),
  hits: z.array(readAdminSearchHitSchema),
});
export type ReadAdminSearchResult = z.infer<typeof readAdminSearchResultSchema>;
