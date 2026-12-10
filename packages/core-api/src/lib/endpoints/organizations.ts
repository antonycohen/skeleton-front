import {AcceptOrganizationTerms, CreateOrganization, Organization, OrganizationMember, UpdateOrganization, UpdateOrganizationTermsExemption} from '@skeleton/core-api-models';
import {ApiClient} from '../api-client/api-client';
import {ApiCollectionResponse, FieldQuery, GetCollectionQueryParams, GetQueryByIdParams,} from '../types';
import {serializeFieldsQuery} from '../utils/serialize-fields-query';
import {GetUserOrganizationsParams} from "../queries/organizations/use-get-user-organizations";

export class OrganizationsEndpoint {
  constructor(private client: ApiClient) {}

  async getOrganization(
    params: GetQueryByIdParams<Organization>,
  ): Promise<Organization> {
    return this.client.getById<Organization>(
      `/api/v1/organizations/${params.id}`,
      params.fields,
    );
  }

  async getOrganizations(
    params: GetCollectionQueryParams<Organization>,
  ): Promise<ApiCollectionResponse<Organization>> {
    const { fields, offset, limit, filters } = params;
    return this.client.getCollection<Organization>(
      `/api/v1/organizations`,
      fields,
      {
        offset,
        limit,
        ...filters,
      },
    );
  }

  async getUserOrganizations(
    params: GetUserOrganizationsParams,
  ): Promise<ApiCollectionResponse<Organization>> {
    const { fields, offset, limit, filters, staticParams, sort } = params;
    return this.client.getCollection<Organization>(
      `/api/v1/users/${staticParams?.userId}/organizations`,
      fields,
      {
        offset,
        limit,
        ...filters,
        sort,
      },
    );
  }

  async createUserOrganization(
    userId: string,
    data: CreateOrganization
  ): Promise<Organization> {
    return this.client.post<Organization>(
      `/api/v1/users/${userId}/organizations`,
      data,
    );
  }

  /** Staff-only creation (`organization:*:create`). */
  async createOrganization(data: CreateOrganization): Promise<Organization> {
    return this.client.post<Organization>(`/api/v1/organizations`, data);
  }

  async removeOrganization(
    organizationId: string,
  ): Promise<void> {
    return this.client.delete<void>(
      `/api/v1/organizations/${organizationId}`,
    );
  }

  async cancelOrganizationDeletion(
    organizationId: string,
  ): Promise<void> {
    return this.client.post<void>(
      `/api/v1/organizations/${organizationId}/cancel-deletion`,
    );
  }

  async updateOrganization(
    organizationId: string,
    updates: UpdateOrganization,
  ): Promise<OrganizationMember> {
    return this.client.patch<OrganizationMember>(
      `/api/v1/organizations/${organizationId}`,
      updates,
    );
  }

  /**
   * Requires two-factor authentication from every member of the workspace. Workspace admins
   * only (403 otherwise); 409 when the caller has no second factor on their own account.
   */
  async requireMfa(organizationId: string): Promise<Organization> {
    return this.client.post<Organization>(
      `/api/v1/organizations/${organizationId}/mfa-requirement`,
    );
  }

  /** Lifts the two-factor authentication requirement. Workspace admins only (403 otherwise). */
  async liftMfaRequirement(organizationId: string): Promise<Organization> {
    return this.client.delete<Organization>(
      `/api/v1/organizations/${organizationId}/mfa-requirement`,
    );
  }

  /**
   * Makes enterprise single sign-on available to the workspace (`sso_available`). Back office only:
   * the permission is held through the super-admin alias, no workspace role grants it.
   */
  async grantSsoAvailability(organizationId: string): Promise<Organization> {
    return this.client.post<Organization>(
      `/api/v1/organizations/${organizationId}/sso-availability`,
    );
  }

  /**
   * Withdraws it. 409 while the workspace's connection is enforced — the requirement is lifted
   * first, and the API's message says so.
   */
  async withdrawSsoAvailability(organizationId: string): Promise<Organization> {
    return this.client.delete<Organization>(
      `/api/v1/organizations/${organizationId}/sso-availability`,
    );
  }

  /**
   * Opts the workspace out of LLM learning: its LLM runs are still recorded, but no longer
   * used to improve prompts — retroactively. Back office only (super-admin alias). Answers the
   * organization with the given `fields`.
   */
  async optOutOfLlmLearning(
    organizationId: string,
    fields?: FieldQuery<Organization>,
  ): Promise<Organization> {
    return this.client.post<Organization>(
      `/api/v1/organizations/${encodeURIComponent(organizationId)}/llm-learning-opt-out`,
      undefined,
      fields ? { params: { fields: serializeFieldsQuery(fields) } } : undefined,
    );
  }

  /** Opts it back in, retroactively too: its past runs may be used to learn again. */
  async optBackIntoLlmLearning(
    organizationId: string,
    fields?: FieldQuery<Organization>,
  ): Promise<Organization> {
    return this.client.delete<Organization>(
      `/api/v1/organizations/${encodeURIComponent(organizationId)}/llm-learning-opt-out`,
      fields ? { params: { fields: serializeFieldsQuery(fields) } } : undefined,
    );
  }

  /**
   * Accepts, for the workspace, the versions of the terms the member was shown (`terms.documents`).
   * Accepted members only (403 otherwise, back-office staff included); 409 when the versions are no
   * longer the current ones. Answers the organization with the given `fields`.
   */
  async acceptTerms(
    organizationId: string,
    data: AcceptOrganizationTerms,
    fields?: FieldQuery<Organization>,
  ): Promise<Organization> {
    return this.client.post<Organization>(
      `/api/v1/organizations/${encodeURIComponent(organizationId)}/terms-acceptance`,
      data,
      fields ? { params: { fields: serializeFieldsQuery(fields) } } : undefined,
    );
  }

  /**
   * Sets or clears the workspace's exemption from the terms prompt (its contract is signed
   * separately). Back office only: the permission is held through the super-admin alias. Records who
   * and when, with the optional reason. Answers the organization with the given `fields`.
   */
  async updateTermsExemption(
    organizationId: string,
    data: UpdateOrganizationTermsExemption,
    fields?: FieldQuery<Organization>,
  ): Promise<Organization> {
    return this.client.put<Organization>(
      `/api/v1/organizations/${encodeURIComponent(organizationId)}/terms-exemption`,
      data,
      fields ? { params: { fields: serializeFieldsQuery(fields) } } : undefined,
    );
  }
}
