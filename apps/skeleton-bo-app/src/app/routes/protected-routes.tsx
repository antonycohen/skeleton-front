import {Navigate, Route, Routes, useLocation} from 'react-router-dom';
import {LayoutDashboardIcon} from 'lucide-react';
import {useConnectedUser} from '@skeleton/core-store-session';
import {ConfigProvider} from '@skeleton/core-config';
import {JobAlertProvider, UserLayout} from '@skeleton/web-layout';
import {CollectionDefaultsProvider, type CollectionDefaults} from '@skeleton/web-collection';
import {AdminDashboardRoutes} from '@skeleton/web-feature-dashboard';
import {AdminUsersRoutes} from '@skeleton/web-feature-users';
import {AdminOrganizationsRoutes} from '@skeleton/web-feature-organizations';
import {AdminProductGroupsRoutes} from "@skeleton/web-feature-payment";
import {AdminLlmRoutes} from "@skeleton/web-feature-ai";
import {AdminEmailsRoutes} from "@skeleton/web-feature-emails";
import {useSyncLanguage, useTranslation} from "@skeleton/core-translations";
import {useUserNavigation} from "../hooks/use-user-navigation";
import {useCustomersNavigation} from "../hooks/use-customers-navigation";
import {usePlatformNavigation} from "../hooks/use-platform-navigation";
import {useAiNavigation} from "../hooks/use-ai-navigation";
import {withCurrentPage} from "../navigation/navigation-items";
import {SidebarBrand} from "../components/sidebar-brand";
import {CommandPaletteProvider, SidebarSearchButton} from '../components/command-palette/command-palette';

/** The back office's lists: 25 rows, the sizes up to 100, one search per pause in the typing. */
const COLLECTION_DEFAULTS: CollectionDefaults = {pageSize: 25, pageSizeOptions: [10, 25, 50, 100], searchDebounceMs: 300};

export const ProtectedRoutes = () => {
  const connectedUser = useConnectedUser();
  const {t} = useTranslation();
  const {pathname} = useLocation();
  const userNavigation = useUserNavigation();
  const customersNavigation = useCustomersNavigation();
  const platformNavigation = usePlatformNavigation();
  const aiNavigation = useAiNavigation();
  // The UI follows the language saved in the user's preferences.
  useSyncLanguage(connectedUser?.localizationPreferences?.language);

  if (!connectedUser) {
    return null;
  }
  // JobAlertProvider wraps every route: a page can hand a background job to
  // the floating widget and navigate away.
  // ConfigProvider loads the feature flags for any screen that reads them (useConfig): without it
  // every flag reads as off. They are the connected admin's flags, as the backend
  // evaluates them for this user outside any workspace; mounted here, once signed in, since the
  // endpoint needs an authenticated caller.
  // CommandPaletteProvider: Ctrl/Cmd+K anywhere, or the sidebar's search field; under the router,
  // since it navigates.
  return (
    <ConfigProvider>
    <CollectionDefaultsProvider value={COLLECTION_DEFAULTS}>
    <JobAlertProvider>
    <CommandPaletteProvider>
    <Routes>
      <Route
        element={
          <UserLayout
            connectedUser={connectedUser}
            navUserItems={userNavigation}
            sidebarHeader={<SidebarBrand version={__APP_VERSION__} />}
            sidebarSearch={<SidebarSearchButton />}
            version={__APP_VERSION__}
            mainNavigationGroups={[
              {
                items: [
                  {
                    title: t('navigation.main.dashboard'),
                    url: `/dashboard`,
                    icon: LayoutDashboardIcon,
                  },
                ]
              },
              {
                sectionName: t('navigation.admin.customers'),
                items: customersNavigation
              },
              {
                sectionName: t('navigation.admin.platform'),
                items: withCurrentPage(platformNavigation, pathname)
              },
              {
                sectionName: t('navigation.admin.ai'),
                items: withCurrentPage(aiNavigation, pathname)
              },
            ]}
          />
        }
      >
        <Route path="dashboard/*" element={<AdminDashboardRoutes />} />
        <Route path="workspaces/*" element={<AdminOrganizationsRoutes />} />
        <Route path="users/*" element={<AdminUsersRoutes />} />
        <Route path="payment/product-groups/*" element={<AdminProductGroupsRoutes />} />
        <Route path="llm/*" element={<AdminLlmRoutes />} />
        <Route path="emails/*" element={<AdminEmailsRoutes />} />
        <Route path="*" element={<Navigate to={'/dashboard'} />} />
      </Route>
    </Routes>
    </CommandPaletteProvider>
    </JobAlertProvider>
    </CollectionDefaultsProvider>
    </ConfigProvider>
  );
};
