import { useTranslation } from '@skeleton/core-translations';

export type BoEnvironment = 'LOCAL' | 'DEV' | 'PREPROD' | 'PROD';

/**
 * Which environment this back office is, from its own address: one build serves every environment
 * (the deploy only fills in its variables), so the hostname is what tells them apart.
 * `localhost` → LOCAL, `bo-preprod.skeleton.example` → PREPROD, `bo-dev…` → DEV, anything else → PROD.
 */
export function boEnvironment(hostname: string): BoEnvironment {
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.localhost')) return 'LOCAL';
  if (/(^|[-.])preprod([-.]|$)/.test(hostname)) return 'PREPROD';
  if (/(^|[-.])dev([-.]|$)/.test(hostname)) return 'DEV';
  return 'PROD';
}

/** Production in red: what staff do there reaches customers. */
const COLOURS: Record<BoEnvironment, string> = {
  LOCAL: 'bg-muted text-muted-foreground',
  DEV: 'bg-blue-100 text-blue-800',
  PREPROD: 'bg-amber-100 text-amber-800',
  PROD: 'bg-red-600 text-white',
};

/** The sidebar header: the app's name and the environment, colour-coded; the badge's initial on the icon rail. */
export function SidebarBrand({ hostname = window.location.hostname, version }: { hostname?: string; version?: string }) {
  const { t } = useTranslation();
  const environment = boEnvironment(hostname);
  const title = version ? `${environment} · v${version}` : environment;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 px-4 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
      <span className="truncate label text-foreground group-data-[collapsible=icon]:hidden">
        {t('navigation.admin.brand')}
      </span>
      <span
        className={`shrink-0 rounded px-1.5 py-0.5 body-sm-dense font-semibold ${COLOURS[environment]}`}
        title={title}
        aria-label={t('navigation.admin.environment', { environment })}
      >
        <span className="group-data-[collapsible=icon]:hidden">{environment}</span>
        <span aria-hidden className="hidden group-data-[collapsible=icon]:inline">{environment[0]}</span>
      </span>
    </div>
  );
}
