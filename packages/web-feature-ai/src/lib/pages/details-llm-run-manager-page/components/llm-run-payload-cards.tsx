import { useEffect, useRef } from 'react';
import { useGetLlmRunFile } from '@skeleton/core-api';
import { LlmRunPayload, LlmRunPayloadMessage } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import { Badge, Card, CardDescription, CardTitle } from '@skeleton/web-components';
import { ContentBlock, FoldGroup, JsonBlock, toReadableJson, useLlmFormat } from '../../shared';

type LlmRunMedia = NonNullable<LlmRunPayloadMessage['media']>[number];

/**
 * An image kept with the run, read through the API (it needs the operator's token, which an
 * `<img src>` cannot send) and shown as a thumbnail that opens full size.
 */
function KeptImage({ runId, media }: { runId: string; media: LlmRunMedia }) {
  const { t } = useTranslation();
  const { formatLlmBytes } = useLlmFormat();
  const { data: blob, error } = useGetLlmRunFile(runId, media.file ?? '', { enabled: !!media.file });
  // Created, set on the image and revoked by the same effect: a re-run (StrictMode, a new blob)
  // gives it a fresh URL instead of leaving one its cleanup already revoked.
  const imageRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!blob || !imageRef.current) return;
    const objectUrl = URL.createObjectURL(blob);
    imageRef.current.src = objectUrl;
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  if (error) {
    return <span className="body-sm text-destructive">{t('adminLlm.payload.unreadable', { file: media.file ?? '' })}</span>;
  }
  if (!blob) {
    return <div className="size-24 animate-pulse rounded-md bg-muted" />;
  }
  return (
    <button
      type="button"
      title={`${media.file} · ${media.mime_type ?? ''} · ${formatLlmBytes(media.bytes) ?? ''}`}
      onClick={() => imageRef.current?.src && window.open(imageRef.current.src, '_blank', 'noreferrer')}
    >
      <img ref={imageRef} alt={media.file ?? t('adminLlm.payload.image')} className="max-h-32 rounded-md border border-border-subtle object-contain" />
    </button>
  );
}

/** What a message carried besides text: the images kept with the run, or a note of what was not kept. */
function MessageMedia({ runId, media }: { runId: string; media: LlmRunMedia[] }) {
  const { t } = useTranslation();
  const { formatLlmBytes } = useLlmFormat();
  const kept = media.filter((item) => item.file);
  const others = media.filter((item) => !item.file);
  return (
    <div className="ml-6 flex flex-col gap-2">
      {kept.length > 0 && (
        <div className="flex flex-wrap items-start gap-2">
          {kept.map((item) => (
            <KeptImage key={item.file} runId={runId} media={item} />
          ))}
        </div>
      )}
      {others.map((item, index) => (
        <span key={index} className="body-sm text-muted-foreground">
          {item.url ? (
            <a href={item.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
              {item.url}
            </a>
          ) : (
            <>
              {item.mime_type ?? t('adminLlm.payload.media')}
              {/* A run recorded since images are kept always has their size: without it, it predates that. */}
              {item.bytes != null
                ? ` · ${formatLlmBytes(item.bytes)} · ${t('adminLlm.payload.mediaNotKept')}`
                : ` · ${t('adminLlm.payload.mediaNotKeptOld')}`}
            </>
          )}
        </span>
      ))}
    </div>
  );
}

const preview = (text: string | null | undefined) => {
  const flat = (text ?? '').replace(/\s+/g, ' ').trim();
  return flat.length > 90 ? `${flat.slice(0, 90)}…` : flat;
};

function MessageBlock({ runId, message, index }: { runId: string; message: LlmRunPayloadMessage; index: number }) {
  const { t } = useTranslation();
  const { formatNumber } = useLlmFormat();
  const text = message.text ?? '';
  return (
    <div className="flex flex-col gap-2">
      <ContentBlock
        title={
          <span className="inline-flex items-center gap-2">
            <Badge variant="outline" className="capitalize">
              {message.role ?? t('adminLlm.payload.message')}
            </Badge>
            <span className="text-muted-foreground">#{index + 1}</span>
          </span>
        }
        meta={
          <>
            <span className="hidden max-w-md truncate md:inline">{preview(text)}</span>
            <span>{t('adminLlm.common.chars', { count: text.length, formatted: formatNumber(text.length) })}</span>
          </>
        }
        content={text}
      />
      {(message.tool_calls ?? []).map((call, callIndex) => (
        <ContentBlock
          key={`call-${call.id ?? callIndex}`}
          className="ml-6"
          title={t('adminLlm.payload.toolCall', { name: call.name ?? t('adminLlm.payload.unknown') })}
          meta={call.id ? <span className="font-mono">{call.id}</span> : undefined}
          content={toReadableJson(call.arguments)}
        />
      ))}
      {(message.responses ?? []).map((response, responseIndex) => (
        <ContentBlock
          key={`response-${response.id ?? responseIndex}`}
          className="ml-6"
          title={t('adminLlm.payload.toolResponse', { name: response.name ?? t('adminLlm.payload.unknown') })}
          meta={response.id ? <span className="font-mono">{response.id}</span> : undefined}
          content={toReadableJson(response.data)}
        />
      ))}
      {(message.media ?? []).length > 0 && <MessageMedia runId={runId} media={message.media ?? []} />}
    </div>
  );
}

type GeneratedImage = { mime_type?: string; b64_json?: string; url?: string };

const isGeneratedImage = (value: unknown): value is GeneratedImage =>
  typeof value === 'object' && value !== null && ('b64_json' in value || 'url' in value);

/** The conversation sent to the model, the tools it used, and its answer: the payload, read. */
export function LlmRunPayloadCards({ runId, payload }: { runId: string; payload: LlmRunPayload }) {
  const { t } = useTranslation();
  const { formatDurationMs, formatNumber } = useLlmFormat();
  const images = Array.isArray(payload.images) ? payload.images.filter(isGeneratedImage) : [];

  return (
    <>
      {payload.messages.length > 0 && (
        <Card className="gap-4 px-6">
          <div className="flex flex-col gap-1">
            <CardTitle>{t('adminLlm.payload.messages.title')}</CardTitle>
            <CardDescription>{t('adminLlm.payload.messages.description')}</CardDescription>
          </div>
          <div className="flex flex-col gap-2">
            {payload.messages.map((message, index) => (
              <MessageBlock key={index} runId={runId} message={message} index={index} />
            ))}
          </div>
        </Card>
      )}

      {Object.keys(payload.promptInputs).length > 0 && (
        <Card className="gap-4 px-6">
          <div className="flex flex-col gap-1">
            <CardTitle>{t('adminLlm.payload.promptInputs.title')}</CardTitle>
            <CardDescription>{t('adminLlm.payload.promptInputs.description')}</CardDescription>
          </div>
          <div className="flex flex-col gap-2">
            {Object.entries(payload.promptInputs).map(([templateId, values]) => (
              <FoldGroup
                key={templateId}
                title={<span className="font-mono">{templateId}</span>}
                meta={<span>{t('adminLlm.payload.promptInputs.count', { count: Object.keys(values).length })}</span>}
                defaultOpen
              >
                {Object.entries(values).map(([name, value]) => {
                  const text = typeof value === 'string' ? value : toReadableJson(value);
                  return (
                    <ContentBlock
                      key={name}
                      title={<span className="font-mono">{`{${name}}`}</span>}
                      meta={<span>{t('adminLlm.common.chars', { count: text.length, formatted: formatNumber(text.length) })}</span>}
                      content={text}
                    />
                  );
                })}
              </FoldGroup>
            ))}
          </div>
        </Card>
      )}

      {payload.prompt != null && (
        <Card className="gap-4 px-6">
          <CardTitle>{t('adminLlm.payload.prompt')}</CardTitle>
          <JsonBlock title={t('adminLlm.payload.instructions')} value={payload.prompt} defaultOpen />
        </Card>
      )}

      {payload.toolCalls.length > 0 && (
        <Card className="gap-4 px-6">
          <div className="flex flex-col gap-1">
            <CardTitle>{t('adminLlm.payload.tools.title')}</CardTitle>
            <CardDescription>{t('adminLlm.payload.tools.description')}</CardDescription>
          </div>
          <div className="flex flex-col gap-2">
            {payload.toolCalls.map((call, index) => (
              <FoldGroup
                key={index}
                title={`${index + 1}. ${call.tool ?? t('adminLlm.payload.tools.tool')}${call.url ? ` · ${call.url}` : ''}`}
                meta={
                  <>
                    {call.outcome && (
                      <Badge variant={call.outcome === 'error' ? 'destructive' : 'secondary'}>{call.outcome}</Badge>
                    )}
                    {call.duration_ms != null && <span>{formatDurationMs(call.duration_ms)}</span>}
                  </>
                }
              >
                {call.input != null && (
                  <ContentBlock title={t('adminLlm.payload.input')} content={toReadableJson(call.input)} defaultOpen />
                )}
                <ContentBlock title={t('adminLlm.payload.answer')} content={toReadableJson(call.response)} defaultOpen />
              </FoldGroup>
            ))}
          </div>
        </Card>
      )}

      <Card className="gap-4 px-6">
        <CardTitle>{t('adminLlm.selection.output')}</CardTitle>
        <JsonBlock
          title={t('adminLlm.payload.answer')}
          value={payload.output}
          defaultOpen
          emptyLabel={t('adminLlm.selection.noOutput')}
        />
        {images.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {images.map((image, index) => (
              <img
                key={index}
                alt={t('adminLlm.payload.generatedImage', { index: index + 1 })}
                className="max-h-64 rounded-lg border border-border-subtle"
                src={image.url ?? `data:${image.mime_type ?? 'image/png'};base64,${image.b64_json}`}
              />
            ))}
          </div>
        )}
      </Card>

      <Card className="gap-4 px-6">
        <CardTitle>{t('adminLlm.payload.request')}</CardTitle>
        <div className="flex flex-col gap-2">
          <JsonBlock
            title={t('adminLlm.common.outputSchema')}
            value={payload.outputSchema}
            emptyLabel={t('adminLlm.common.rawText')}
          />
          <JsonBlock title={t('adminLlm.payload.options')} value={payload.options} />
          <JsonBlock title={t('adminLlm.payload.providerUsage')} value={payload.nativeUsage} />
        </div>
      </Card>
    </>
  );
}
