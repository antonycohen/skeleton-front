import type {ReactNode} from 'react';
// Uncomment this line to use CSS modules
// import styles from './app.module.css';

import {BrowserRouter} from 'react-router-dom';
import {TranslationProvider, useTranslation} from '@skeleton/core-translations';
import {SessionProvider} from '@skeleton/core-store-session';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {ReactQueryDevtools} from '@tanstack/react-query-devtools';
import {RootRoutes} from './routes/root-routes';
import {ThemeProvider} from 'next-themes';
import {PostHogErrorBoundary, PostHogProvider} from '@posthog/react'
import type {CaptureResult} from 'posthog-js'
import {Button, ErrorPlaceholder, Toaster} from "@skeleton/web-components";
import {maskExceptionEvent, useStaticAssetsUrl} from "@skeleton/core-utils";
import {ConfigProvider} from "@skeleton/core-config";
import {useReportSessionDrops} from './hooks/use-report-session-drops';
import {usePostHogIdentity} from './hooks/use-posthog-identity';
import {useForwardAppEvents} from './hooks/use-forward-app-events';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
    },
  },
});


const SENSITIVE_QUERY_PARAMS = ['code', 'state', 'access_token', 'refresh_token', 'id_token'];
const URL_PROPERTIES = ['$current_url', '$referrer', '$initial_current_url', '$initial_referrer'];

const scrubSensitiveQueryParams = (value: string): string => {
  try {
    const parsed = new URL(value, window.location.origin);
    let modified = false;
    SENSITIVE_QUERY_PARAMS.forEach((param) => {
      if (parsed.searchParams.has(param)) {
        parsed.searchParams.set(param, '[redacted]');
        modified = true;
      }
    });
    return modified ? parsed.toString() : value;
  } catch {
    return value;
  }
};

const options = {
  api_host: import.meta.env.VITE_PUBLIC_POSTHOG_HOST,
  defaults: '2026-01-30',
  // Unhandled errors and rejected promises, whatever the PostHog project's setting; the render errors
  // reach PostHog through PostHogErrorBoundary. Console errors stay out: too noisy.
  capture_exceptions: {
    capture_unhandled_errors: true,
    capture_unhandled_rejections: true,
    capture_console_errors: false,
  },
  before_send: (captured: CaptureResult | null) => {
    // An error leaves masked of personal data (emails, phones, IPs, tokens, keys, secrets, URL query values)
    const event = maskExceptionEvent(captured);
    if (!event?.properties) return event;
    URL_PROPERTIES.forEach((prop) => {
      const value = event.properties[prop];
      if (typeof value === 'string') {
        event.properties[prop] = scrubSensitiveQueryParams(value);
      }
    });
    return event;
  },
} as const

const YourFallbackComponent = ({error}: { error: unknown }) => {
  // Rendered above TranslationProvider: messages resolve in the default locale.
  const {t} = useTranslation();
  const assetsUrl = useStaticAssetsUrl();
  console.log({
    error: error
  });
  return (
    <div className="h-screen">
      <ErrorPlaceholder image={<img
        src={`${assetsUrl}/error-illustration.svg`}
        alt=""
        className="h-100vh w-[280px] object-cover"
      />} title={t('common.error')}

                        actions={
                          <Button size="sm" onClick={() => window.location.reload()}>
                            {t('common.reloadPage')}
                          </Button>
                        }
      />
    </div>
  )
}

const POSTHOG_KEY = import.meta.env.VITE_PUBLIC_POSTHOG_KEY;

/**
 * Inside the PostHog provider, which the hooks read: who the events belong to (user, workspace), the
 * sessions the app drops, and the events the packages announce.
 */
const PostHogSession = () => {
  usePostHogIdentity();
  useReportSessionDrops();
  useForwardAppEvents();
  return null;
};

/** Analytics are optional: without a PostHog key the app runs without them. */
const AnalyticsProvider = ({children}: {children: ReactNode}) => {
  if (!POSTHOG_KEY) {
    return <>{children}</>;
  }
  return (
    <PostHogProvider apiKey={POSTHOG_KEY} options={options}>
      <PostHogSession/>
      {children}
    </PostHogProvider>
  );
};

export function App() {

  return (
    // `.dark` on <html> switches the web-themes tokens. By default it follows the computer's
    // setting, live; the user menu's Appearance submenu overrides it (stored under storageKey).
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange storageKey="skeleton-theme">
      <AnalyticsProvider>
        <PostHogErrorBoundary
          fallback={YourFallbackComponent}
        >
          <QueryClientProvider client={queryClient}>
            {/* Development builds only (the package renders nothing in production); `VITE_QUERY_DEVTOOLS=false`
                in apps/skeleton-app/.env.local hides its button. */}
            {import.meta.env.VITE_QUERY_DEVTOOLS !== 'false' && (
              <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left"/>
            )}
            <Toaster/>
            <BrowserRouter>
              <TranslationProvider>
                <SessionProvider>
                  <ConfigProvider>
                    <RootRoutes/>
                  </ConfigProvider>
                </SessionProvider>
              </TranslationProvider>
            </BrowserRouter>
          </QueryClientProvider>
        </PostHogErrorBoundary>
      </AnalyticsProvider>
    </ThemeProvider>
  );
}

export default App;
