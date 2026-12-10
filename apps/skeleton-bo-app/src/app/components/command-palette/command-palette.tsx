import { createContext, type KeyboardEvent, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ActivityIcon,
  LayoutGridIcon,
  ListChecksIcon,
  SearchIcon,
  UsersIcon,
  WorkflowIcon,
  type LucideIcon,
} from 'lucide-react';
import type { AdminSearchKind, ReadAdminSearchHit } from '@skeleton/core-api-models';
import { adminSearch, useAdminSearch } from '@skeleton/core-api';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from '@skeleton/core-translations';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@skeleton/web-components';
import { groupHits, isUuid, KIND_LABEL_KEYS, pathOfHit, SECTION_LABEL_KEYS } from './hit-path';
import { forgetRecentItems, readRecentItems, rememberRecentItem } from './recent-items';

const ICONS: Record<AdminSearchKind, LucideIcon> = {
  // The sidebar's icons, where it has the kind
  workspace: LayoutGridIcon,
  user: UsersIcon,
  job: ListChecksIcon,
  llm_run: ActivityIcon,
  agent_run: WorkflowIcon,
};

/** Fewer characters match too much: the backend answers nothing either. */
const MIN_TEXT_LENGTH = 2;
const DEBOUNCE_MS = 250;

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** "⌘K" on a Mac, "Ctrl K" elsewhere. */
export const paletteShortcutLabel = () => (isMac() ? '⌘K' : 'Ctrl K');

const itemValue = (hit: ReadAdminSearchHit) => `${hit.kind}:${hit.id}`;

function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    if (delayMs === 0) return;
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return delayMs === 0 ? value : debounced;
}

type PaletteContext = { openPalette: () => void };
const CommandPaletteContext = createContext<PaletteContext | null>(null);

/** Opens the palette from anywhere under the provider (the sidebar's search field). */
export function useCommandPalette(): PaletteContext {
  const context = useContext(CommandPaletteContext);
  if (!context) throw new Error('useCommandPalette needs a CommandPaletteProvider');
  return context;
}

/**
 * The back office's command palette: Ctrl/Cmd+K anywhere, or the sidebar's search field. Must sit
 * under the router: it navigates.
 */
export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey) {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const value = useMemo(() => ({ openPalette: () => setOpen(true) }), []);
  return (
    <CommandPaletteContext.Provider value={value}>
      {children}
      {/* Mounted while open: each opening starts empty, with the recent items as they are now */}
      {open && <CommandPalette open onOpenChange={setOpen} />}
    </CommandPaletteContext.Provider>
  );
}

/**
 * Searches as one types (debounced; an id at once), five hits per section. Enter opens, Ctrl/Cmd+Enter
 * opens in a new tab. A pasted id holding exactly one record opens on Enter, even before its answer is in.
 * Opened empty, it lists the records last opened from it in this browser.
 */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const [selected, setSelected] = useState('');
  /** The id whose Enter came before its answer: opened when the answer comes, if still the text. */
  const [opening, setOpening] = useState<string | null>(null);
  const latestText = useRef('');
  const [recent, setRecent] = useState(() => readRecentItems());

  const trimmed = text.trim();
  const byId = isUuid(trimmed);
  const debounced = useDebounced(trimmed, byId ? 0 : DEBOUNCE_MS);
  // Both: what is typed now (a text just cleared stays in `debounced` for a moment), and what is searched
  const searchable = byId || (trimmed.length >= MIN_TEXT_LENGTH && debounced.length >= MIN_TEXT_LENGTH);
  const settled = debounced === trimmed;
  const { data, isPending, isError, error, isPlaceholderData } = useAdminSearch(searchable ? debounced : '', {
    enabled: open && searchable,
    // A refusal or a missing endpoint will not change by asking again: say so at once
    retry: (failures, failure) => failure.statusCode >= 500 && failures < 2,
  });
  // The answer to what is typed now, not the previous one kept while the next loads
  const current = data && settled && !isPlaceholderData ? data : undefined;
  // Only the answer to what is typed now: the previous one, kept on screen while the next loads, would
  // be selected still, and Enter would open one of its records
  const hits = useMemo(() => (searchable ? (current?.hits ?? []) : []), [current, searchable]);
  const groups = useMemo(() => groupHits(hits), [hits]);

  const close = useCallback(() => {
    onOpenChange(false);
    setText('');
    setOpening(null);
    latestText.current = '';
  }, [onOpenChange]);

  const go = useCallback(
    (hit: ReadAdminSearchHit, newTab: boolean) => {
      setRecent(rememberRecentItem(hit));
      const path = pathOfHit(hit);
      if (newTab) {
        window.open(path, '_blank', 'noopener');
        return;
      }
      close();
      navigate(path);
    },
    [close, navigate],
  );

  // Enter on a pasted id before its answer came in. The same query (shared with the list's, so
  // asked once) is awaited, and its one record opened, unless the text changed meanwhile.
  const openWhenFound = (id: string, newTab: boolean) => {
    setOpening(id);
    queryClient
      .fetchQuery({ queryKey: ['admin-search', id], queryFn: () => adminSearch(id), staleTime: 30_000 })
      .then((result) => {
        if (latestText.current !== id) return;
        setOpening(null);
        if (result.exactId && result.hits.length === 1) go(result.hits[0], newTab);
      })
      .catch(() => setOpening(null));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter') return;
    const newTab = event.metaKey || event.ctrlKey;
    if (byId && !current) {
      event.preventDefault();
      openWhenFound(trimmed, newTab);
      return;
    }
    if (newTab) {
      event.preventDefault();
      const hit = (trimmed.length === 0 ? recent : hits).find((candidate) => itemValue(candidate) === selected);
      if (hit) go(hit, true);
    }
  };

  let status: ReactNode = null;
  if (trimmed.length === 0) status = recent.length === 0 ? t('commandPalette.status.empty') : null;
  else if (!byId && trimmed.length < MIN_TEXT_LENGTH) status = t('commandPalette.status.tooShort');
  else if (isError && settled)
    status = error?.message
      ? t('commandPalette.status.failedWithReason', { reason: error.message.replace(/\.+$/, '') })
      : t('commandPalette.status.failed');
  else if (!current && opening === trimmed) status = t('commandPalette.status.opening');
  else if (!current && (hits.length === 0 || isPending)) status = t('commandPalette.status.searching');
  else if (current && current.hits.length === 0)
    status = current.exactId
      ? t('commandPalette.status.noRecordForId')
      : t('commandPalette.status.noMatch', { text: debounced });

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent scrollable={false} showCloseButton={false} className="top-[20%] translate-y-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogTitle className="sr-only">{t('commandPalette.title')}</DialogTitle>
        <DialogDescription className="sr-only">{t('commandPalette.description')}</DialogDescription>
        <Command shouldFilter={false} loop value={selected} onValueChange={setSelected} onKeyDown={onKeyDown}>
          <CommandInput
            value={text}
            onValueChange={(value) => {
              setText(value);
              latestText.current = value.trim();
              setOpening(null);
            }}
            placeholder={t('commandPalette.placeholder')}
            aria-label={t('commandPalette.title')}
          />
          <CommandList className="max-h-[min(60vh,480px)]">
            {trimmed.length === 0 && recent.length > 0 && (
              <CommandGroup heading={t('commandPalette.recent')}>
                {recent.map((hit) => (
                  <HitItem key={itemValue(hit)} hit={hit} showKind onSelect={() => go(hit, false)} />
                ))}
                <CommandItem
                  value="forget-recent-items"
                  onSelect={() => {
                    forgetRecentItems();
                    setRecent([]);
                  }}
                  className="text-muted-foreground"
                >
                  <span className="pl-6">{t('commandPalette.clearRecent')}</span>
                </CommandItem>
              </CommandGroup>
            )}
            {status ? (
              <div className="px-4 py-6 text-center body text-muted-foreground" role="status">
                {status}
              </div>
            ) : (
              <CommandEmpty>{t('commandPalette.status.nothingFound')}</CommandEmpty>
            )}
            {!status &&
              groups.map((group) => (
                <CommandGroup
                  key={group.kind}
                  heading={
                    current?.exactId
                      ? t('commandPalette.byId', { section: t(SECTION_LABEL_KEYS[group.kind]) })
                      : t(SECTION_LABEL_KEYS[group.kind])
                  }
                >
                  {group.hits.map((hit) => (
                    <HitItem key={itemValue(hit)} hit={hit} showKind={!!current?.exactId} onSelect={() => go(hit, false)} />
                  ))}
                </CommandGroup>
              ))}
          </CommandList>
          <div className="flex items-center gap-4 border-t px-3 py-2 body-sm text-muted-foreground">
            <span>{t('commandPalette.hint.open')}</span>
            <span>{t('commandPalette.hint.newTab', { modifier: isMac() ? '⌘' : 'Ctrl' })}</span>
            <span>{t('commandPalette.hint.close')}</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

function HitItem({ hit, showKind, onSelect }: { hit: ReadAdminSearchHit; showKind: boolean; onSelect: () => void }) {
  const { t } = useTranslation();
  const Icon = ICONS[hit.kind];
  const kindLabel = t(KIND_LABEL_KEYS[hit.kind]);
  return (
    <CommandItem value={itemValue(hit)} onSelect={onSelect}>
      <Icon />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{hit.title || kindLabel}</span>
        {hit.subtitle && <span className="truncate body-sm text-muted-foreground">{hit.subtitle}</span>}
      </div>
      {showKind && <span className="shrink-0 body-sm text-muted-foreground">{kindLabel}</span>}
    </CommandItem>
  );
}

/** The sidebar's search field: opens the palette. An icon on the collapsed rail. */
export function SidebarSearchButton() {
  const { t } = useTranslation();
  const { openPalette } = useCommandPalette();
  const label = t('commandPalette.searchButton', { shortcut: paletteShortcutLabel() });
  return (
    <button
      type="button"
      onClick={openPalette}
      className="flex h-8 w-full items-center gap-2 rounded-md border bg-background px-2 body-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
      aria-label={label}
      title={label}
    >
      <SearchIcon className="size-4 shrink-0" />
      <span className="flex-1 truncate text-left group-data-[collapsible=icon]:hidden">
        {t('commandPalette.searchPlaceholder')}
      </span>
      <kbd className="rounded border bg-muted px-1 font-mono text-[11px] group-data-[collapsible=icon]:hidden">
        {paletteShortcutLabel()}
      </kbd>
    </button>
  );
}
