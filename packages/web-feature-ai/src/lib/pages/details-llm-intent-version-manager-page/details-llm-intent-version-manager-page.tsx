import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { HistoryIcon, ListIcon } from 'lucide-react';
import { useGetLlmIntentVersionById, useGetLlmIntentVersions } from '@skeleton/core-api';
import { useTranslation } from '@skeleton/core-translations';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardTitle,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@skeleton/web-components';
import { LayoutContent, LayoutHeader, LayoutTopbar, useBreadcrumb } from '@skeleton/web-layout';
import { DetailList, DetailRow, JsonBlock, useLlmFormat } from '../shared';
import { IntentChangesCard } from './components/intent-changes-card';
import { IntentPromptsCard, PROMPTS_CARD_ID, PromptsMode } from './components/intent-prompts-card';
import { intentPrompts } from './intent-version-diff';
import { shortId } from '@skeleton/core-utils';

/** The versions of one intent are few; the previous one is looked for among the newest of them. */
const SIBLINGS_LIMIT = 200;

function IdList({ ids }: { ids: string[] | null | undefined }) {
  const { t } = useTranslation();
  if (!ids?.length) return <span className="text-muted-foreground">{t('common.none')}</span>;
  return (
    <span className="flex flex-wrap justify-end gap-1">
      {ids.map((id) => (
        <Badge key={id} variant="outline" className="font-mono">
          {id}
        </Badge>
      ))}
    </span>
  );
}

export function LlmIntentVersionDetailsManagerPage() {
  const { t } = useTranslation();
  const { formatLlmDate, modalityLabel, profileLabel } = useLlmFormat();
  const { intentVersionId = '' } = useParams<{ intentVersionId: string }>();
  // No `fields`: the API answers every field, the definition and the profile chain included.
  const { data: version, isLoading, error } = useGetLlmIntentVersionById(
    { id: intentVersionId },
    { enabled: !!intentVersionId },
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const promptsMode: PromptsMode = searchParams.get('prompts') === 'changes' ? 'changes' : 'text';
  const setPromptsMode = (mode: PromptsMode) =>
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (mode === 'changes') next.set('prompts', 'changes');
        else next.delete('prompts');
        return next;
      },
      { replace: true },
    );

  // The previous version: the one of the same intent with the highest number below this one's.
  const hasEarlier = (version?.version ?? 0) > 1;
  const siblings = useGetLlmIntentVersions(
    { fields: { id: null, version: null }, filters: { name: version?.name ?? '' }, offset: 0, limit: SIBLINGS_LIMIT },
    { enabled: !!version?.name && hasEarlier },
  );
  const previousId = useMemo(() => {
    const current = version?.version ?? 0;
    return (siblings.data?.data ?? [])
      .filter((sibling) => sibling.version != null && sibling.version < current)
      .sort((a, b) => (b.version ?? 0) - (a.version ?? 0))[0]?.id;
  }, [siblings.data, version?.version]);
  const previousQuery = useGetLlmIntentVersionById({ id: previousId ?? '' }, { enabled: !!previousId });
  // `null`: none to compare with; `undefined`: it could not be loaded.
  const previous = !version || !hasEarlier || (siblings.data && !previousId) ? null : previousQuery.data;
  const previousLoading = hasEarlier && (siblings.isLoading || (!!previousId && previousQuery.isLoading));

  const prompts = useMemo(
    () => intentPrompts(version?.definition, previous ? previous.definition : undefined, profileLabel),
    [version?.definition, previous, profileLabel],
  );

  const title = version ? `${version.name} · v${version.version ?? '?'}` : t('adminLlm.intentVersion.title');
  const breadcrumbs = useBreadcrumb(
    [
      { label: t('adminLlm.breadcrumb.home'), to: '/' },
      { label: t('adminLlm.breadcrumb.intentVersions'), to: '/llm/intents' },
      ...(version?.name
        ? [{ label: version.name, to: `/llm/intents?name=${encodeURIComponent(version.name)}` }]
        : []),
      { label: version ? `v${version.version ?? '?'}` : shortId(intentVersionId), to: `/llm/intents/${intentVersionId}` },
    ],
    true,
  );

  const profiles = [...(version?.profiles ?? [])].sort(
    (a, b) => (a.role === 'baseline' ? -1 : 0) - (b.role === 'baseline' ? -1 : 0) || (a.priority ?? 0) - (b.priority ?? 0),
  );

  return (
    <div>
      <header className="sticky top-0 z-30">
        <LayoutTopbar breadcrumbs={breadcrumbs} />
      </header>
      <LayoutContent>
        <LayoutHeader
          pageTitle={title}
          pageDescription={version?.description ?? t('adminLlm.intentVersion.description')}
          actions={
            version?.name && (
              <>
                <Button variant="outline" asChild>
                  <Link to={`/llm/intents?name=${encodeURIComponent(version.name)}`}>
                    <HistoryIcon className="size-4" />
                    {t('adminLlm.intentVersion.allVersions')}
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link to={`/llm/runs?intent=${encodeURIComponent(version.name)}`}>
                    <ListIcon className="size-4" />
                    {t('adminLlm.actions.runsOfIntent')}
                  </Link>
                </Button>
              </>
            )
          }
        />

        {isLoading && !version ? (
          <div className="flex max-w-5xl flex-col gap-6">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : error && !version ? (
          <Card className="max-w-5xl gap-2 border-rose-200 px-6">
            <CardTitle className="text-rose-700">
              {error.httpCode === 404 ? t('adminLlm.intentVersion.notFound') : t('adminLlm.intentVersion.loadError')}
            </CardTitle>
            <CardDescription>{error.error}</CardDescription>
          </Card>
        ) : (
          version && (
            <div className="flex max-w-5xl flex-col gap-6">
              <Card className="gap-4 px-6">
                <CardTitle>{t('adminLlm.columns.version')}</CardTitle>
                <DetailList>
                  <DetailRow label={t('adminLlm.columns.intent')} mono>
                    {version.name}
                  </DetailRow>
                  <DetailRow label={t('adminLlm.columns.version')}>{version.version != null ? `v${version.version}` : null}</DetailRow>
                  <DetailRow label={t('adminLlm.columns.modality')}>
                    {modalityLabel(version.modality)}
                  </DetailRow>
                  <DetailRow label={t('adminLlm.columns.output')}>
                    {version.structuredOutput
                      ? `${t('adminLlm.common.structured')}${version.outputType ? ` · ${version.outputType}` : ''}`
                      : t('adminLlm.common.rawText')}
                  </DetailRow>
                  <DetailRow label={t('adminLlm.columns.created')}>{formatLlmDate(version.createdAt)}</DetailRow>
                  <DetailRow label={t('adminLlm.columns.lastRegistered')}>{formatLlmDate(version.lastRegisteredAt)}</DetailRow>
                  <DetailRow label={t('adminLlm.columns.contentHash')} mono>
                    {version.contentHash}
                  </DetailRow>
                  <DetailRow label={t('adminLlm.agentRun.inputs')}>
                    <IdList ids={version.inputs} />
                  </DetailRow>
                  <DetailRow label={t('adminLlm.intent.systemPrompts')}>
                    <IdList ids={version.systemPromptIds} />
                  </DetailRow>
                  <DetailRow label={t('adminLlm.intent.userPrompts')}>
                    <IdList ids={version.userPromptIds} />
                  </DetailRow>
                </DetailList>
              </Card>

              <IntentChangesCard
                version={version}
                previous={previous}
                isLoading={previousLoading}
                prompts={prompts}
                onShowPromptChanges={() => {
                  setPromptsMode('changes');
                  document.getElementById(PROMPTS_CARD_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              />

              <IntentPromptsCard
                prompts={prompts}
                mode={promptsMode}
                onModeChange={setPromptsMode}
                previousLabel={previous ? `v${previous.version ?? '?'}` : undefined}
              />

              <Card className="gap-4 px-6">
                <div className="flex flex-col gap-1">
                  <CardTitle>{t('adminLlm.intentVersion.profileChain.title')}</CardTitle>
                  <CardDescription>{t('adminLlm.intentVersion.profileChain.description')}</CardDescription>
                </div>
                {profiles.length === 0 ? (
                  <p className="body text-muted-foreground">{t('adminLlm.intentVersion.profileChain.empty')}</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('adminLlm.intentVersion.profileChain.role')}</TableHead>
                        <TableHead>{t('adminLlm.intentVersion.profileChain.priority')}</TableHead>
                        <TableHead>{t('adminLlm.run.summary.profile')}</TableHead>
                        <TableHead>{t('adminLlm.run.summary.effort')}</TableHead>
                        <TableHead>{t('adminLlm.run.summary.providerModel')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {profiles.map((profile, index) => (
                        <TableRow key={`${profile.role}-${profile.priority}-${index}`}>
                          <TableCell>
                            <Badge variant={profile.role === 'baseline' ? 'secondary' : 'outline'}>
                              {profile.role === 'baseline'
                                ? t('adminLlm.intentVersion.profileChain.roleBaseline')
                                : profile.role === 'fallback'
                                  ? t('adminLlm.intentVersion.profileChain.roleFallback')
                                  : (profile.role ?? '-')}
                            </Badge>
                          </TableCell>
                          <TableCell>{profile.priority ?? '-'}</TableCell>
                          <TableCell className="font-mono body-sm">{profile.profile ?? '-'}</TableCell>
                          <TableCell>{profile.effort ?? '-'}</TableCell>
                          <TableCell className="max-w-72">
                            <span className="break-all body-sm">
                              {profile.provider ?? '-'} · {profile.model ?? '-'}
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
                {profiles.some((profile) => profile.profileConfig) && (
                  <div className="flex flex-col gap-2">
                    {profiles.map((profile, index) =>
                      profile.profileConfig ? (
                        <JsonBlock
                          key={`config-${index}`}
                          title={t('adminLlm.intentVersion.profileChain.settingsOf', {
                            profile: profile.profile ?? t('adminLlm.run.summary.profile'),
                          })}
                          value={profile.profileConfig}
                        />
                      ) : null,
                    )}
                  </div>
                )}
              </Card>

              <Card className="gap-4 px-6">
                <CardTitle>{t('adminLlm.intentVersion.definition')}</CardTitle>
                <div className="flex flex-col gap-2">
                  <JsonBlock
                    title={t('adminLlm.common.outputSchema')}
                    value={version.outputSchema}
                    emptyLabel={t('adminLlm.common.rawText')}
                  />
                  <JsonBlock title={t('adminLlm.intentVersion.fullDefinition')} value={version.definition} />
                </div>
              </Card>
            </div>
          )
        )}
      </LayoutContent>
    </div>
  );
}
