# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Skeleton is an Nx-based React monorepo with Vite, TypeScript, and Tailwind CSS: a reusable SaaS frontend (multi-workspace customer app + back office) meant to be forked as the starting point of a product. The workspace uses pnpm for package management.

## Commands

### Development

```bash
npx nx dev @skeleton/skeleton-app        # Start the customer app on port 4200
npx nx dev @skeleton/skeleton-bo-app     # Start the back office on port 4400
npx nx serve @skeleton/skeleton-app      # Alternative dev server command
```

### Build & Preview

```bash
npx nx build @skeleton/skeleton-app      # Production build
npx nx preview @skeleton/skeleton-app    # Preview production build (port 4300; BO: 4500)
```

### Storybook

`apps/storybook` (`@skeleton/storybook`) is the UI catalogue: tokens, components and every screen on a
mock API (MSW). Stories are colocated (`*.stories.tsx` next to the component) and import fixtures,
mocks and helpers from `@skeleton/storybook-support` (`packages/storybook-support`). Conventions:
`apps/storybook/README.md`.

```bash
npx nx storybook @skeleton/storybook         # Dev server on port 6006
npx nx build-storybook @skeleton/storybook   # Static build (apps/storybook/dist)
npx nx typecheck @skeleton/storybook         # Typechecks every story
node apps/storybook/scripts/smoke.mjs        # Renders every story headlessly (needs the dev server)
```

### Testing

```bash
npx nx test @skeleton/skeleton-app       # Run tests with Vitest
npx nx test @skeleton/skeleton-app --coverage  # Run tests with coverage
npx nx test <package-name>       # Run tests for specific package
```

### Code Quality

```bash
npx nx lint @skeleton/skeleton-app       # Run ESLint
npx nx typecheck @skeleton/skeleton-app  # Run TypeScript type checking
npx nx typecheck <package-name>  # Type check specific package
npx nx run-many -t lint,test,typecheck   # What CI runs (.github/workflows/_checks.yml)
node scripts/check-translations.mjs      # Check translation keys and locale parity
```

### Workspace Management

```bash
npx nx show projects                    # List all projects
npx nx show project @skeleton/skeleton-app      # Show specific project configuration
npx nx graph                            # Visualize project dependencies
npx nx sync                             # Sync workspace configuration
```

## Architecture

### Workspace Structure

The monorepo is organized into three main directories:

- **`apps/`** - Application entry points
  - `skeleton-app/` - Customer web app (port 4200), workspace-scoped under `/w/:organizationId`
  - `skeleton-bo-app/` - Back office (port 4400), fixed top-level routes
  - `storybook/` - UI catalogue (port 6006): tokens, components and every screen on an MSW mock API
- **`packages/`** - Shared libraries organized by domain and purpose
- **`tools/`** - Custom Nx plugins and build tools (`tailwind-sync-plugin`)

### Package Organization

Packages follow a naming convention that indicates their purpose:

#### Core Packages (`core-*`)

Backend-agnostic business logic and state management:

- `core-api` - API client (`skeletonApi`), endpoint classes and TanStack Query hooks
- `core-api-models` - Shared Zod schemas and inferred TypeScript types
- `core-config` - App configuration provider; `useConfig().isFeatureEnabled('<flag>')` reads backend feature flags from `GET /api/v1/app-configuration`, per workspace (flags are declared in `core-api-models/src/lib/app-configuration/models.ts`)
- `core-store-oauth` - OAuth state management using Zustand with cookie persistence
- `core-store-session` - Session management, user context, and protected route components
- `core-store-workspace` - Zustand store holding the current workspace id (sent as the `X-Skeleton-OrganizationId` header)
- `core-translations` - i18n (react-intl): `TranslationProvider`, `useTranslation()`, `useSyncLanguage()` and the JSON catalogs (see "Internationalization")
- `core-utils` - Shared utility functions, and the tracking helpers (`trackAppEvent` app events bus, `maskExceptionEvent` error masking, UTM/GTM). Back-office formatting lives in `bo-format.ts`: `formatDate` (`Nov 27, 2026`), `formatDateTime`, `formatWhen` (relative for the past week, then the date), `formatNumber` / `formatCount` / `formatPercent`, `shortId` (the 8 first characters of an id) and `BO_EMPTY` (`—`), each taking `{ locale: intl.locale }`; `customerAppUrl(workspaceId, path)` derives the customer app's address of a workspace screen from the back office's own host (`bo[-env].<domain>` → `app[-env].<domain>`, `localhost:4400` → `:4200`)
- `core-workspace` - `WorkspaceProvider`, current-workspace hooks (`useGetCurrentWorkspaceId`, `useCurrentWorkspaceUrlPrefix`) and subscription-plan helpers

#### Web Packages (`web-*`)

Frontend-specific UI components and features:

- `web-components` - Reusable UI components (built with Radix UI and shadcn/ui patterns). Back-office building blocks in `custom/`: `ConfirmDialog` (names the object and the effect; use it before a mutation that matters), `EntityRef` (a record by name linking to its back-office page, else its short id with a copy button), `DetailList` / `DetailRow`, `SingleFacetFilter` (one-value server-side filter), `copyText` / `useCopyText` (announces a copy only once it worked), `CopyCustomerAppLink`, and `StaffActingProvider` (null in the customer app: a reused customer screen asks staff to confirm, naming the workspace). In `ui/`: `TabsList indicator="sliding"` (one active surface that slides to the tab chosen; every tab list shows its focus ring from the keyboard only), `NavigationMenu` (shadcn's, `viewport={false}` for one panel per item), `Button size="xl"` (a marketing call to action)
- `web-layout` - Application layout components (shell, sidebar, navigation, breadcrumb, background job alerts). `LayoutContent width="full"` for top-level lists; `UserLayout` takes optional `sidebarHeader` / `sidebarSearch` slots (the back office's brand and search; unset in the customer app); `workspaceRootedCrumbs` roots a record's breadcrumb in its workspace
- `web-themes` - Tailwind theme configuration and CSS variables
- `web-form` - Form components and utilities (react-hook-form + zod, `handleApiError`). `useRecordForm(options, { id, values })` replaces `useForm({ values })` on a form editing a record that can be read again meanwhile: a refetch keeps the fields being edited and refreshes the others; call `markSaved(id)` in the save's `onSuccess`
- `web-collection` - Data collection/table components. `rowHref` makes a row open its page (Ctrl/Cmd or middle click: a new tab; links and menus in the row keep their own click); `CollectionDefaultsProvider` sets an app's page size, size options and search debounce (the back office: 25 rows, 10/25/50/100, 300 ms; nothing changes without it); a faceted filter can be single-choice; a column's `meta.resizable: { defaultWidth, minWidth? }` gives its header a handle to drag (or arrow keys once focused), the width kept for the page's lifetime and its cells cut to it
- `web-funnel` - Multi-step funnel (stepper) layout and routing helpers
- `web-ai` - AI chat UI: renders the streamed assistant messages (content blocks, input plugins) and the composer (see "AI Assistant")

#### Feature Packages (`web-feature-*`)

Self-contained feature modules with routes, pages, and components:

- `web-feature-login` - Authentication flows (login, OAuth callback, signup, logout, access denied)
- `web-feature-dashboard` - Workspace dashboard (`DashboardRoutes`) and back-office dashboard (`AdminDashboardRoutes`)
- `web-feature-ai` - AI assistant pages (`AiRoutes`: conversation list + conversation detail), built on `web-ai`; back-office LLM observability (`AdminLlmRoutes`: configuration, intent versions, LLM runs, agent runs)
- `web-feature-users` - Account settings (`AccountRoutes`) and back-office user administration (`AdminUsersRoutes`)
- `web-feature-organizations` - Workspaces, teams, security (SSO/MFA/SCIM), service accounts, and back-office organization administration
- `web-feature-payment` - Billing, paywall, plans, and back-office product groups
- `web-feature-emails` - Back-office transactional e-mail templates (`AdminEmailsRoutes`): the list by category, and a template's preview (see "Back office")

Each feature package exports a `*Routes` component (e.g., `LoginRoutes`, `AccountRoutes`, `AdminUsersRoutes`) that defines its routing structure.

#### Storybook Support (`storybook-support`)

Story-only code (providers, app shell, MSW handlers and fixtures per domain), imported by `*.stories.tsx` files as `@skeleton/storybook-support` — never by application code. Packages with stories declare `"implicitDependencies": ["!@skeleton/storybook-support"]` to keep the Nx graph acyclic.

### Application Architecture

#### Routing Structure

The app uses a hierarchical routing system:

1. **`apps/skeleton-app/src/app/routes/root-routes.tsx`** - Top-level router that splits between:
   - `/login/*`, `/signup`, `/logout/*` → public routes from `web-feature-login`
   - `/*` → `ProtectedRoutes` (requires authentication)

2. **Protected routes** wrap authenticated pages with:
   - `ProtectedPage` component - Checks for OAuth access token, redirects to `/login` if missing
   - `WorkspaceProvider` - Everything authenticated lives under `/w/:organizationId`
   - `UserLayout` - Provides navigation shell with sidebar and header
   - Feature routes mounted in `workspace-routes.tsx` (`dashboard/*`, `assistant/*`, `account/*`, `workspaces/*`) and `workspace-settings-routes.tsx` (`settings/teams`, `settings/security`, `settings/service-accounts`, `settings/billing/*`, `settings/account/*`)

3. **Back office** (`apps/skeleton-bo-app/src/app/routes/protected-routes.tsx`) mounts `Admin*Routes` at fixed paths: `dashboard/*`, `workspaces/*`, `users/*`, `payment/product-groups/*`, `emails/*`, `llm/*`. Its sidebar is grouped into sections: Dashboard, written inline in `mainNavigationGroups`, then Customers, Platform and AI, each from a `use-*-navigation` hook in `apps/skeleton-bo-app/src/app/hooks/`; a sub-item folded under a group is lit through `withCurrentPage(items, pathname)` (`navigation/navigation-items.ts`, `SidebarNavigation`'s `isActive`), and a sub-item lit on its own path only takes `end`.

4. **Feature Routes** - Each `web-feature-*` package exports a `*Routes` component containing its internal routing using React Router's nested `<Routes>` and `<Route>` components.

See the `routes` and `page-components` rules (`.claude/rules/`) for the detailed conventions.

#### State Management

- **Zustand stores** for global state (OAuth tokens, session data, current workspace, background jobs)
- Stores use `persist` middleware with custom cookie storage for cross-tab synchronization
- **TanStack Query** for server state management with `staleTime: Infinity` default in the customer app; the back office uses a 30 s `staleTime` and refetches on window focus (staff come back to a list and expect it fresh), which is why its record forms use `useRecordForm`
- Query hooks are colocated with API client in `core-api/lib/queries/*`

#### Authentication Flow

1. User accesses protected route → `ProtectedPage` checks `accessToken` from `useOAuthStore`
2. No token → redirects to `/login`, stores the target URL (path, query and hash) in localStorage (`target-url`)
3. Login flow → OAuth2 authorization code + PKCE (`/oauth2/authorize`, `/oauth2/token`, redirect `/login/callback`) with a random `state` (32 bytes, kept beside the verifier in localStorage, checked before the code exchange, both forgotten once it succeeds) → tokens stored in `core-store-oauth` (cookie `skeleton-auth-store`, `skeleton-auth-store-bo` for the back office, 30 days)
4. The connected user is loaded from `GET /api/v1/users/{sub}` (`sub` claim of the JWT access token)
5. After login → the dispatcher opens the stored target only when `postLoginTarget` accepts it as a path of this app (no open redirect), else home
6. Renewal (`TokenManager`): one tab at a time, always spending the refresh token the shared cookie holds (`adoptStoredAuth`); a 401 forces a renewal (`getTokenAfterUnauthorized`). Tokens are cleared only when the token endpoint refuses (a 4xx other than 408/429, or no refresh token): a network failure or a 5xx keeps them and fails the request. `reset(reason)` then fires the `skeleton:auth-session-dropped` window event (`AUTH_SESSION_DROPPED_EVENT`), which skeleton-app reports to PostHog as `f.auth_session.dropped` with its reason (`use-report-session-drops`); a plain `reset()` (a sign-out the user asked for) fires nothing
7. Sign-out (`/logout`) ends this sign-in on the API first (`DELETE /api/v1/users/{id}/sessions/current`, 3 s at most) so the tokens stop working at once, then goes through the portal's `/logout`. Account settings → Security → Sessions signs out of every device (`DELETE /api/v1/users/{id}/sessions`), then navigates to `/logout` with `{ sessionEnded: true }` (`LogoutNavigationState`) so the revoked token is not sent again (its 401 and refused renewal would be reported as a dropped session); a password change also signs out
8. Both apps import `./zod-jitless` first in `main.tsx`: Zod's JIT probe (`new Function`) would be a CSP `script-src` violation

#### API Client Pattern

`core-api` exports a singleton `skeletonApi` instance (`packages/core-api/src/lib/api.ts`) with endpoint methods:

- Base URL from `VITE_API_URL` environment variable
- Request/response keys are converted camelCase ↔ snake_case (axios-case-converter)
- The current workspace id is sent in the `X-Skeleton-OrganizationId` header, unless the request names its own: `ApiRequestConfig.workspaceId` (`null` for none), for an answer kept under a workspace in its query key, since the open workspace may change while the request waits for its token
- Endpoint classes (e.g., `UsersEndpoint`, `ServiceAccountsEndpoint`, `AiConversationsEndpoint`) encapsulate API calls
- Custom hooks wrap API calls with TanStack Query (e.g., `useGetUsers`, `useGetUserById`)

For the full conventions use the `api-request-guide` skill.

#### API Models Pattern (`core-api-models`)

Models are defined in `packages/core-api-models/src/lib/<entity>/models.ts` using Zod schemas. For the full conventions (layered schema pattern, naming rules, examples, and checklist), use the `api-model-guide` skill.

#### Feature Flags, Quotas & Paywall

- **Feature flags**: `useConfig().isFeatureEnabled('aiAssistant')` (`@skeleton/core-config`). Add a flag to `readFeaturesConfigurationsSchema` in `core-api-models/src/lib/app-configuration/models.ts`.
  - Flags are read per workspace: the request carries the workspace (`X-Skeleton-OrganizationId`) so that a backend whose segment rules read it (`organization.id`) can answer differently from one workspace to another. `useGetAppConfiguration({ workspaceId })` keeps them under `['app-configuration', workspaceId]` and sends the request in that workspace (`null`: in none).
  - `ConfigProvider` is mounted once around the app (flags outside any workspace) and again around a workspace's screens with its `workspaceId` (`protected-routes.tsx`); `useConfig` reads the nearest one. The workspace's screens wait for its flags, through the retries of a failed request, and render with the defaults only once every attempt failed: read at their default, a route behind a flag would redirect before the answer. The back office mounts one `ConfigProvider` (the admin's flags, outside any workspace) in its protected routes.
- **Quotas** are generic: driven by `organization.activeQuotas` (each quota carries its feature `featureKey` / `displayName`). Never hardcode a product-specific quota.
- **Paywall**: `const { openPaywall } = useOpenPaywall()` (`@skeleton/web-feature-payment`), then `openPaywall('quota_exceeded', { quota: '<featureKey>' })`, or `openPaywall('role')` / `openPaywall('sso')`.

#### Analytics (PostHog)

Only skeleton-app sends to PostHog (the back office does not), and only with `VITE_PUBLIC_POSTHOG_KEY` set: without it `AnalyticsProvider` (`app.tsx`) renders the app without PostHog.

- **Identity** (`use-posthog-identity`): once the signed-in user is loaded and the access token still names them, PostHog `identify`s them by user id alone (the person's properties come from the backend's identify), then `group('organization', workspaceId)` for the workspace on screen, again at each switch. A sign-out, or a session the app drops, clears the token and `reset`s PostHog, so the next person starts anonymous.
- **Errors**: unhandled errors and rejected promises are captured (`capture_exceptions`, console errors left out), render errors through `PostHogErrorBoundary`. `before_send` runs `maskExceptionEvent` (`core-utils`, `tracking/error-masking.ts`): the `$exception_*` properties lose their emails, phone numbers, IPs, JWTs, credentials, keys, secret pairs and URL query values, stack frames kept (a backend sending its own errors should mask them alike). No lookbehind in those patterns (Safari before 16.4 cannot parse one, and the bundle would not load); the spec pins it.
- **App events**: packages never import PostHog. They call `trackAppEvent(APP_EVENTS.<name>, properties)` (`core-utils`), which announces the event on the window, and skeleton-app forwards it (`use-forward-app-events`); outside the app (Storybook, a unit test) nothing is sent. Names follow `f.<object>.<action>` (the backend's are `b.<object>.<action>`): add one to `APP_EVENTS` with its properties in `AppEventProperties` (snake_case, ids, no personal data). Send only what the server cannot see (a click, a copy: `CopyButton`'s `onCopy`). Shipped: `f.auth_session.dropped {reason}`.

#### AI Assistant

- `skeletonApi.aiConversations` → `/api/v1/organizations/{orgId}/ai-conversations` (CRUD) and `/{id}/messages` (GET lists messages newest-first; POST streams Anthropic-format SSE events).
- `web-ai` renders the stream; `web-feature-ai` provides the Assistant pages mounted at `/w/:organizationId/assistant`. The `aiAssistant` feature flag is declared for gating it.
- The composer (`AiChat` → `AiChatInput`): Enter sends only what the send button would (nothing while an answer streams, nor an empty message). `maxMessageLength` (`CHAT_MESSAGE_MAX_LENGTH`, 10,000, the backend's `ChatRequestDto.MAX_MESSAGE_LENGTH`: pass it on every chat) keeps a longer message in the field with a line saying why (`overLimitHint` to word it), `composerHint` is a short note facing the send button, `composerSuggestions` (`{ label, message }`) a row of one-click asks above the field, and a new `composerFocusKey` focuses the field with a reflection over its border. The frame eases to its new height (at once with reduced motion).

#### LLM observability (back office)

- `AdminLlmRoutes` (`web-feature-ai`, mounted at `/llm/*`, sidebar group *AI* from `use-ai-navigation`): `config` (profiles, image profiles when the API sends them, intents with their chain and prompts, JSON export), `intents` and `intents/:id` (stored intent versions, each diffed against the previous one: prompts line by line, the rest of the definition value by value), `runs` and `runs/:id` (every recorded LLM call, one row per attempt, filtered from the address bar; totals of the filter; JSONL export; payload, attempts, operator rating), `agent-runs` and `agent-runs/:id` (steps, LLM runs per step, timeline with keyboard selection, step input download).
- `skeletonApi.llmObservability` → `/api/v1/admin/llm/{config,intents,runs,agent-runs}` (super admin). Its reads skip the client's camel-casing and go through `camelizeKeysExcept(body, LLM_OPAQUE_KEYS)` (`core-api`, `key-case.ts`): payloads, schemas, prompts keyed by id, agent states and intent definitions keep the keys the backend stored. Downloads (`_export`, payload, files, step input) come back as Blobs.
- Formatting goes through `useLlmFormat()` (`web-feature-ai`, `pages/shared/llm`): dates, durations, USD costs, token counts and sizes in the reader's locale, status labels, profile labels. The pure helpers (`agent-run-timeline.ts`, `intent-version-diff.ts`, `llm-settings.ts`) take their formatter or labeller as a parameter and default to English, so their specs stay locale-free. Strings live in the `adminLlm` namespace.
- A workspace's **LLM learning opt-out**: `OrganizationLlmLearningCard` on the back-office profile tab (`POST`/`DELETE /api/v1/organizations/{id}/llm-learning-opt-out`, confirmed in a dialog; it applies to the runs already recorded too, so the hook also invalidates the LLM runs). `organization.llmLearningOptOut` carries the state; the profile tab reads it in a query of its own, because an API without the field answers 400 and that must not take the rest of the tab down.

#### Back office

- **Sidebar header**: `SidebarBrand` (`apps/skeleton-bo-app/src/app/components`) shows the environment read from the hostname (`boEnvironment`: LOCAL, DEV, PREPROD, PROD in red; one build serves every environment) and the version (`__APP_VERSION__`, from `APP_VERSION` or the app's `package.json`, set in `vite.config.mts`; its `html-app-version` plugin also writes it into `index.html`'s `?v=` icon links, as skeleton-app's does).
- **Command palette** (`components/command-palette`): Ctrl/Cmd+K or the sidebar's search field. `skeletonApi.adminSearch` → `GET /api/v1/admin/search?q=&limit=` (`useAdminSearch`, 250 ms pause, an id at once) answers workspaces and users by name and, for an id, jobs, LLM runs and agent runs; `pathOfHit` (`hit-path.ts`) maps each kind to its back-office page (a new kind: add it to `adminSearchKindSchema`, `pathOfHit` and the palette's labels). Enter opens, Ctrl/Cmd+Enter opens a new tab. Opened empty, it lists the last 8 records opened from it (`recent-items.ts`, localStorage of this browser only).
- **E-mail templates** (`web-feature-emails`, `/emails`): `skeletonApi.adminEmails` → `GET /api/v1/admin/emails` (every transactional template the backend sends: name, title, category, recipient, trigger, provider template id) and `GET /api/v1/admin/emails/{templateName}/preview` (`html`, `subject`, `source`: rendered by Brevo or read from the repository, and the sample `params`, which keep their keys: `ADMIN_EMAIL_OPAQUE_KEYS`). The preview renders the HTML in a sandboxed `srcDoc` iframe (no script, no same origin, no referrer) at 600 or 375 px. A category the app does not know yet is listed after the known ones, under its raw name.
- **Lists**: top-level lists use `LayoutContent width="full"` and `rowHref`; ids of other records go through `EntityRef`; dates and numbers through `bo-format`.
- **A user's workspaces** (`UserWorkspacesSection`, `web-feature-users`): the Role column reads `organization.memberRole` (`member_role`, filled on `GET /api/v1/users/{id}/organizations` only) in a second query over the same page, sort and search, merged in through the list query's `select`: an API without the field answers 400, and that leaves a dash in the column instead of taking the list down.

#### GDPR: account deletion, terms, workspace deletion and archive

- **Account deletion** (`web-feature-users`): `DELETE /api/v1/users/{id}` schedules it and answers `{ deleteAt }` (14 days later, `ACCOUNT_DELETION_DELAY_DAYS`); the API signs the account out everywhere (this token included) and e-mails the date, the dialog then says the date and its Continue goes to `/logout` with `{ sessionEnded: true }` (`LogoutNavigationState`: no sign-in left to end on the API). Signing in again before the date cancels it: the API stamps `deletion_cancelled_at`, `DeletionCancelledNotice` (mounted once in `protected-routes.tsx`) reads it in a query of its own, says it once and clears it (`DELETE /api/v1/users/{id}/deletion-cancellation`). An erased account has no name nor e-mail left (`email` is nullable on user refs): name users with `userDisplayName(user, t('common.deletedUser'))` (`core-api-models`), never `firstName + lastName`.
- **Terms acceptance** (`web-feature-organizations`, `components/terms`): `terms` is a non-default organization field, read with `useGetOrganizationTerms` (`fields=id,terms`, one cache entry per workspace). The documents, their versions and their URLs come from the API (`terms.documents`): the app types no version and no legal text. `WorkspaceTermsGate` (after the workspace routes) shows the blocking `TermsAcceptanceModal` to any member (`canAccept`) while `!accepted && !promptHidden`; `POST /organizations/{id}/terms-acceptance` sends the versions shown (409 when they changed meanwhile). `WorkspaceTermsNotice` (the workspace banner) tells a non-member (back-office staff) a member must, dismissable per user, workspace and versions. Back office: `OrganizationTermsCard` (history, `PUT /organizations/{id}/terms-exemption` with an optional reason).
- **Workspace deletion**: `DeleteOrganizationModal` says the delay (`WORKSPACE_DELETION_DELAY_DAYS`), what is deleted and kept; the dashboard alert shows `deleteAt` and cancels. Back office: `OrganizationDeletionCard` (the date, cancel, and the read-only process from `GET /admin/organizations/{id}/deletion-process`) and `WorkspaceArchiveCard` (`POST`/`GET /organizations/{id}/archives`, polled while one is prepared, `GET …/archives/{archiveId}/_download` as a Blob). `ApiError` reads a JSON error out of a Blob answer, so a refused download still carries its error code.

#### SCIM provisioning (directory-managed members)

- **Security page** (`web-feature-organizations`, `edit-security-page`): `ScimProvisioningCard`, inside `SsoSection` (admins of a workspace entitled to SSO): the switch (`POST`/`DELETE /organizations/{id}/scim/enablement`, 409 while a prerequisite is unmet, each one linked to its card through `CardAnchorLink` / `SECURITY_CARD_ANCHORS`), the base URL, the tokens (`/scim/tokens`, two at most, `SCIM_TOKENS_MAX`) and, once on, the directory groups mapped to a role (`/scim/group-mappings`, Admin behind `MapGroupToAdminModal` and `confirmAdmin`). A token's value only exists in the creation answer: `useCreateScimToken` never caches it (`gcTime: 0`, invalidation only), `GenerateScimTokenModal` keeps it in its state and cannot be closed until the admin confirms having saved it. Editors and viewers get `ScimAdminOnlyCard` (`organization.scimStatus`). The shown-once banner and copyable field are shared with the service-account secret (`components/shown-once-secret`).
- **Team page**: `scimManaged` / `roleManaged` (admins only, null otherwise) give the Directory badge and *Deactivated by directory*; while `scimStatus === 'enabled'` the row actions the directory owns are disabled with their reason (`member-directory-state.ts`). Every 409 on a member refreshes the member lists (`refreshMembersOnConflict`).
- **Back office**: a read-only SCIM block on the workspace's SSO card (`OrganizationScimState`, never a token value), and on a user the account-wide sign-in block a directory set (`signInBlockedAt` / `signInBlockedBy`), lifted with `DELETE /users/{id}/sign-in-block`.
- **Sign-in**: `account_deactivated` (`ACCOUNT_REFUSALS`, `web-feature-login`) is final: it ends on the denied page in words, never retried.
- Relative times ("5 minutes ago") go through `formatTimeAgo(intl, value)` (`web-feature-organizations/src/lib/utils`), in the active locale.

### Internationalization

All user-visible text goes through `@skeleton/core-translations` (react-intl):

- `const { t, tNode, tIfKey, isKeyExist } = useTranslation()`; `t('teams.invite.title', { name })` returns a string, `tNode` allows rich text (`<b>`, `<br>`, …), `tIfKey` translates a value only when it is a known key (used for server messages and zod errors).
- Catalogs: `packages/core-translations/src/lib/translations/<locale>/<namespace>.json` — locales `en` and `fr`, flat keys prefixed by their namespace (`common.save`, `teams.invite.title`), auto-merged with `import.meta.glob` (adding a namespace = adding its two files).
- Every key goes in **both** `en` and `fr`. Reuse `common.*` keys for generic labels (Save, Cancel, Delete…).
- Zod validation messages are `validation.*` keys; `FieldError` translates them via `tIfKey`.
- Locale resolution: stored choice (`localStorage` `skeleton-locale`) → browser language → `en`. Apps call `useSyncLanguage(connectedUser.localizationPreferences.language)` so the UI follows the user's saved preference.
- Without a provider (unit tests rendering a component alone) `useTranslation` falls back to English.
- Dates, lists and numbers follow the active locale: `intl.formatDate` / `intl.formatList` / `intl.formatNumber` from `useTranslation()`, never `toLocaleDateString('en-US')` or a date-fns English pattern in user-visible text.
- A new namespace file is picked up by `import.meta.glob`, but vitest's module cache (`node_modules/.vitest-cache`) keeps the old glob result of the catalogs' `index.ts` until that file changes: clear the cache locally after adding one, or prefer an existing namespace.
- Run `node scripts/check-translations.mjs` to validate that every used key exists and that locales have the same keys.

See the `translations` rule (`.claude/rules/translations.md`).

### Key Configuration Files

- **`nx.json`** - Nx workspace configuration with plugin setup and target defaults
- **`tsconfig.base.json`** - TypeScript path mappings: `@skeleton/*` → `packages/*/src/index.ts`
- **`apps/<app>/.env`** (from `.env.example`) - `VITE_API_URL`, `VITE_OAUTH_CLIENT_ID`, `VITE_AUTH_COOKIE_NAME`, `VITE_STATIC_ASSETS_URL`, `VITE_PUBLIC_POSTHOG_KEY`/`HOST` (skeleton-app only), `VITE_SALES_URL`, `VITE_SUPPORT_EMAIL`, `VITE_DOCUMENTATION_URL`, `VITE_PAYWALL_PRODUCT_GROUP_ID`, `VITE_ALLOW_INSECURE_URLS`; `VITE_QUERY_DEVTOOLS=false` (in `apps/skeleton-app/.env.local`) hides the TanStack Query devtools button
- **`apps/<app>/src/styles.css`** - Global styles with `@source` directives listing all packages for Tailwind
- **`.github/workflows/ci.yml`** + **`_checks.yml`** - PR checks (lint, test, typecheck via `nx run-many`)

### Technology Stack

- React 19 with TypeScript 6 (strict mode)
- React Router v7 for routing
- Vite 8 for building and dev server
- Tailwind CSS v4 with `@tailwindcss/vite` plugin
- TanStack Query v5 for server state
- TanStack Table 9 for data tables (via `web-collection`)
- Zustand v5 for client state
- Zod 4 for schemas and validation
- react-intl for internationalization
- Radix UI primitives for accessible components
- Vitest 5 for testing
- ESLint with TypeScript rules
- Nx 24 for monorepo orchestration

### Tailwind Integration

The custom `@skeleton/tailwind-sync-plugin` automatically updates `@source` directives in `apps/skeleton-app/src/styles.css` (and the back office's) to include all packages. This ensures Tailwind scans all components for utility classes. The plugin runs via `npx nx sync`. Storybook (tagged `type:storybook`) is skipped: its stylesheet scans `packages/` as a whole.

### Creating New Packages

For scaffolding new packages (feature, core, or web), including the Nx generator commands and post-creation wiring, use the `package-creation` skill.

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

# General Guidelines for working with Nx

- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- You have access to the Nx MCP server and its tools, use them to help the user
- When answering questions about the repository, use the `nx_workspace` tool first to gain an understanding of the workspace architecture where applicable.
- When working in individual projects, use the `nx_project_details` mcp tool to analyze and understand the specific project structure and dependencies
- For questions around nx configuration, best practices or if you're unsure, use the `nx_docs` tool to get relevant, up-to-date docs. Always use this instead of assuming things about nx configuration
- If the user needs help with an Nx configuration or project graph error, use the `nx_workspace` tool to get any errors

<!-- nx configuration end-->
