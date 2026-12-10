/**
 * Error events reach PostHog masked of personal data: an error message can quote an email, a token or an address,
 * and PostHog's error tracking keeps it as it is. A backend that sends its own errors to PostHog should mask them
 * with these same rules: keep both sides in step.
 *
 * No lookbehind in these patterns: Safari before 16.4 cannot parse one, and a regex literal it cannot parse stops
 * the whole bundle from loading. Where a pattern would look behind, the character before is captured and put back.
 */

const JWT = /eyJ[A-Za-z0-9_-]{5,2048}\.[A-Za-z0-9_-]{5,8192}\.[A-Za-z0-9_-]*/g;
const AUTHORIZATION = /\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi;
const API_KEY = /\b(?:(?:sk|pk|rk|phc|phx|whsec)_[A-Za-z0-9_]{12,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/g;
/**
 * `password=…`, `token: …`, and their JSON form (`"refresh_token":"…"`): the name may carry a short prefix
 * (`refresh_token`, `x-api-key`), and a quoted value is masked whole, spaces included.
 */
const SECRET_PAIR =
  /\b([\w-]{0,40}(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|client[_-]?secret))("?\s*[=:]\s*)("[^"]*"|'[^']*'|[^\s,;&"']+)/gi;
/** The local part is bounded (an address is at most 254 characters), so a long run without `@` is scanned fast. */
const EMAIL = /[A-Za-z0-9._%+-]{1,254}@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
/** An international number (`+33 6 12 34 56 78`): a leading `+` and at least eight digits. */
const PHONE = /(^|[^\w+])\+\d[\d .()-]{6,}\d/g;
const QUERY_VALUE = /([?&][A-Za-z0-9_.\-[\]]+=)[^&#\s"'<>]+/g;
/** Not inside a longer dotted number (`1.2.3.4.5`), but an address ending a sentence (`… from 203.0.113.7.`) is one. */
const IPV4 = /(^|[^\d.])(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}(?!\d|\.\d)/g;
/** Colon-separated hex groups; {@link isIpv6} keeps the ones that are addresses, not times. */
const IPV6_CANDIDATE = /(^|[^\w:])([0-9A-Fa-f]{0,4}(?::[0-9A-Fa-f]{0,4}){2,7})(?![\w:])/g;

/**
 * A masked text is cut to this length, so a huge message (a minified dump, a base64 blob) is not sent whole.
 * Masking runs on the main thread, in `before_send`: a text is first cut a margin beyond this length, then masked,
 * then cut to it, so the work stays bounded and a cut never leaves half an address unmasked. Error messages are far
 * shorter.
 */
export const MAX_MASKED_LENGTH = 10_000;
/** Longer than any address, token or key the patterns mask, so one straddling the final cut is still whole. */
const CUT_MARGIN = 10_000;

/** An abbreviated address (`::`) or a full one (eight groups); `12:30:45` is a time. */
function isIpv6(candidate: string): boolean {
  if (candidate.includes('::')) {
    return /[^:]/.test(candidate);
  }
  return candidate.split(':').length === 8;
}

/** The text with its emails, phone numbers, IPs, tokens, keys, secrets and URL query values replaced by a tag. */
export function maskPersonalData(text: string): string {
  if (!text) return text;
  const masked = text
    .slice(0, MAX_MASKED_LENGTH + CUT_MARGIN)
    .replace(JWT, '[jwt]')
    .replace(AUTHORIZATION, '$1 [credentials]')
    .replace(API_KEY, '[key]')
    .replace(SECRET_PAIR, (_match, name: string, separator: string, value: string) => {
      const quote = value[0] === '"' || value[0] === "'" ? value[0] : '';
      return `${name}${separator}${quote}[masked]${quote}`;
    })
    .replace(EMAIL, '[email]')
    .replace(PHONE, '$1[phone]')
    .replace(QUERY_VALUE, '$1[masked]')
    .replace(IPV4, '$1[ip]')
    .replace(IPV6_CANDIDATE, (_match, before: string, candidate: string) =>
      before + (isIpv6(candidate) ? '[ip]' : candidate),
    );
  return masked.length > MAX_MASKED_LENGTH || text.length > MAX_MASKED_LENGTH + CUT_MARGIN
    ? `${masked.slice(0, MAX_MASKED_LENGTH)}…[truncated]`
    : masked;
}

/** Every string inside `value` masked; stack frames are code, not data, and pass as they are. */
function maskDeep(value: unknown): unknown {
  if (typeof value === 'string') return maskPersonalData(value);
  if (Array.isArray(value)) return value.map(maskDeep);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, field]) => [key, key === 'stacktrace' ? field : maskDeep(field)]),
    );
  }
  return value;
}

/** The part of a PostHog event this needs (posthog-js's `CaptureResult`), so the package stays free of posthog-js. */
type CapturedEvent = { event: string; properties?: Record<string, unknown> };

/**
 * A PostHog `before_send` step: an exception event (`$exception`) leaves masked of personal data in its
 * `$exception_*` properties (message, exceptions' `value`, steps, raw stack); its stack frames are kept. Every other
 * property is left alone: PostHog's own (browser, URL, ids, and `token`, the project key, which the key pattern would
 * otherwise mask and so lose the event), and every other event.
 */
export function maskExceptionEvent<T extends CapturedEvent>(event: T | null): T | null {
  if (event?.event !== '$exception' || !event.properties) return event;
  const properties = Object.fromEntries(
    Object.entries(event.properties).map(([key, value]) => [
      key,
      key.startsWith('$exception_') ? maskDeep(value) : value,
    ]),
  );
  return { ...event, properties };
}
