import { describe, expect, it } from 'vitest';
// Through the package index, the way the apps load it: the organization models lean on lazy schemas
// of other modules (subscriptions, quotas) that resolve in the index's order.
import { readOrganizationSchema } from '../../index';

const ORGANIZATION_ID = '0a000000-0000-4000-8000-000000000001';

/** Every key of a read schema as null: what stands for the fields a request did not ask for. */
const nulls = (shape: object) => Object.fromEntries(Object.keys(shape).map((key) => [key, null]));

describe('readOrganizationSchema — terms', () => {
  // `GET /organizations/{id}?fields=id,terms`, as the back office gets it (test versions)
  it('parses where the workspace stands with the terms, its history and its exemption', () => {
    const organization = readOrganizationSchema.parse({
      ...nulls(readOrganizationSchema.shape),
      id: ORGANIZATION_ID,
      terms: {
        accepted: false,
        acceptedAt: null,
        promptHidden: true,
        canAccept: false,
        documents: [{ document: 'terms-of-service', version: 'tos-test-7', url: 'https://legal.test/terms' }],
        acceptances: [
          {
            id: '11111111-0000-4000-8000-000000000001',
            acceptedAt: '2026-01-10T08:00:00.123456Z',
            documents: [{ document: 'terms-of-service', version: 'tos-test-6' }],
            userId: '22222222-0000-4000-8000-000000000001',
            user: { id: '22222222-0000-4000-8000-000000000001', firstName: null, lastName: null, email: null },
          },
        ],
        exemption: {
          exempt: true,
          reason: 'MSA-1',
          changedAt: '2026-11-25T14:00:00Z',
          changedById: '33333333-0000-4000-8000-000000000001',
          changedBy: null,
        },
      },
    });

    expect(organization.terms?.promptHidden).toBe(true);
    expect(organization.terms?.acceptances?.[0].user?.email).toBeNull();
    expect(organization.terms?.exemption?.reason).toBe('MSA-1');
  });

  it('still parses what an older backend answers: no terms at all', () => {
    const older: Record<string, unknown> = { ...nulls(readOrganizationSchema.shape), id: ORGANIZATION_ID };
    delete older['terms'];

    expect(readOrganizationSchema.parse(older).terms).toBeUndefined();
  });
});
