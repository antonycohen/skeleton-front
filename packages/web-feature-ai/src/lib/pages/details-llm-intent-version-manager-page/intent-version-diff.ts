type Json = Record<string, unknown>;

export type IntentPromptKind = 'system' | 'user' | 'code' | 'replacement';
type TemplateKind = Exclude<IntentPromptKind, 'replacement'>;

/** Where a version's definition keeps each kind of prompt, by template id (or name, for code). */
const PROMPT_KEYS: Record<TemplateKind, string> = {
  system: 'system_prompts',
  user: 'user_prompts',
  code: 'code_prompts',
};

export type IntentPromptStatus = 'added' | 'removed' | 'changed' | 'unchanged';

export interface IntentPrompt {
  kind: IntentPromptKind;
  id: string;
  /** For a template a profile sends instead of the intent's: which profile, instead of which template. */
  replaces?: { profile: string; template: string };
  /** The text in this version; `null` for a prompt only the previous version had. */
  text: string | null;
  /** The text in the previous version; `null` when it had no such prompt. */
  previousText: string | null;
  /** Against the previous version; absent when there is none to compare with. */
  status?: IntentPromptStatus;
}

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const promptsOf = (definition: Json | null | undefined, kind: TemplateKind): Record<string, string> => {
  const prompts = definition?.[PROMPT_KEYS[kind]];
  if (!isObject(prompts)) return {};
  return Object.fromEntries(
    Object.entries(prompts).map(([id, text]) => [id, typeof text === 'string' ? text : JSON.stringify(text, null, 2)]),
  );
};

/**
 * Names a profile of the chain by its position: `baseline` for the first, `fallback 2` for the
 * third. The pages pass one in the reader's language; the default is English.
 */
export type ProfileLabel = (priority: number) => string;

const englishProfileLabel: ProfileLabel = (priority) => (priority === 0 ? 'baseline' : `fallback ${priority}`);

type Replacement = { id: string; text: string; profile: string; template: string };

/** The templates the profiles of the chain send instead of the intent's, keyed by profile position and replaced template. */
function replacementsOf(definition: Json | null | undefined, profileLabel: ProfileLabel): Map<string, Replacement> {
  const replacements = new Map<string, Replacement>();
  const profiles = definition?.['profiles'];
  if (!Array.isArray(profiles)) return replacements;
  profiles.forEach((entry, index) => {
    const replaced = isObject(entry) ? entry['prompt_replacements'] : undefined;
    if (!isObject(replaced)) return;
    const priority = typeof entry['priority'] === 'number' ? entry['priority'] : index;
    const name = typeof entry['profile'] === 'string' ? entry['profile'] : '';
    for (const [template, by] of Object.entries(replaced)) {
      if (!isObject(by)) continue;
      replacements.set(`${priority}:${template}`, {
        id: String(by['template'] ?? ''),
        text: typeof by['text'] === 'string' ? by['text'] : '',
        profile: `${profileLabel(priority)}${name ? ` (${name})` : ''}`,
        template,
      });
    }
  });
  return replacements;
}

const statusOf = (compare: boolean, text: string | null, previousText: string | null): IntentPromptStatus | undefined =>
  !compare
    ? undefined
    : text === null
      ? 'removed'
      : previousText === null
        ? 'added'
        : text === previousText
          ? 'unchanged'
          : 'changed';

/**
 * Every prompt of the version (system, user, then the ones built in code, then the ones a profile
 * sends instead), each with its previous text when `previous` is given; a prompt only the previous
 * version had comes last in its kind.
 */
export function intentPrompts(
  definition: Json | null | undefined,
  previous?: Json | null,
  profileLabel: ProfileLabel = englishProfileLabel,
): IntentPrompt[] {
  const compare = previous !== undefined && previous !== null;
  return [
    ...templatePrompts(definition, previous, compare),
    ...replacementPrompts(definition, previous, compare, profileLabel),
  ];
}

/** What the profiles send instead of the intent's templates; matched with the previous version by profile and replaced template. */
function replacementPrompts(
  definition: Json | null | undefined,
  previous: Json | null | undefined,
  compare: boolean,
  profileLabel: ProfileLabel,
): IntentPrompt[] {
  const current = replacementsOf(definition, profileLabel);
  const before = compare ? replacementsOf(previous, profileLabel) : new Map<string, Replacement>();
  const keys = [...current.keys(), ...[...before.keys()].filter((key) => !current.has(key))];
  return keys.map((key): IntentPrompt => {
    const now = current.get(key);
    const was = before.get(key);
    const shown = (now ?? was) as Replacement;
    const text = now ? now.text : null;
    const previousText = was ? was.text : null;
    return {
      kind: 'replacement',
      id: shown.id,
      replaces: { profile: shown.profile, template: shown.template },
      text,
      previousText,
      status: statusOf(compare, text, previousText),
    };
  });
}

function templatePrompts(definition: Json | null | undefined, previous: Json | null | undefined, compare: boolean): IntentPrompt[] {
  return (Object.keys(PROMPT_KEYS) as TemplateKind[]).flatMap((kind) => {
    const current = promptsOf(definition, kind);
    const before = compare ? promptsOf(previous, kind) : {};
    const ids = [...Object.keys(current), ...Object.keys(before).filter((id) => !(id in current))];
    return ids.map((id): IntentPrompt => {
      const text = current[id] ?? null;
      const previousText = before[id] ?? null;
      return { kind, id, text, previousText, status: statusOf(compare, text, previousText) };
    });
  });
}

/** One value of the definition that differs; `before` absent = added, `after` absent = removed. */
export interface DefinitionChange {
  /** The path's segments, e.g. `['profiles', 0, 'config', 'temperature']`. */
  path: (string | number)[];
  before?: unknown;
  after?: unknown;
}

/** What the prompts maps hold is compared as prompts ({@link intentPrompts}), the name never differs. */
const SKIPPED = new Set(['name', ...Object.values(PROMPT_KEYS)]);
/** Lists compared as sets: a placeholder added in the middle is one change, not a shift of all the next. */
const SETS = new Set(['inputs']);

/**
 * Walks both values together: an entry only one side has is one change, whole (an added fallback,
 * not each of its settings); a leaf that differs is a change of its own.
 */
function compare(before: unknown, after: unknown, path: (string | number)[], into: DefinitionChange[]) {
  if (isObject(before) && isObject(after)) {
    const keys = [...Object.keys(after), ...Object.keys(before).filter((key) => !(key in after))];
    for (const key of keys) {
      if (!(key in before)) into.push({ path: [...path, key], after: after[key] });
      else if (!(key in after)) into.push({ path: [...path, key], before: before[key] });
      else compare(before[key], after[key], [...path, key], into);
    }
  } else if (Array.isArray(before) && Array.isArray(after)) {
    for (let index = 0; index < Math.max(before.length, after.length); index++) {
      if (index >= before.length) into.push({ path: [...path, index], after: after[index] });
      else if (index >= after.length) into.push({ path: [...path, index], before: before[index] });
      else compare(before[index], after[index], [...path, index], into);
    }
  } else if (JSON.stringify(before) !== JSON.stringify(after)) {
    into.push({ path, before, after });
  }
}

/** A replacement's text is compared as a prompt: here, only which template replaces which. */
const withoutTexts = (value: unknown): unknown =>
  isObject(value)
    ? Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'text').map(([key, child]) => [key, withoutTexts(child)]))
    : value;

function tidyReplacements(changes: DefinitionChange[]): DefinitionChange[] {
  return changes.flatMap((change) => {
    if (!change.path.includes('prompt_replacements')) return [change];
    if (change.path[change.path.length - 1] === 'text') return [];
    const tidy: DefinitionChange = { path: change.path };
    if ('before' in change) tidy.before = withoutTexts(change.before);
    if ('after' in change) tidy.after = withoutTexts(change.after);
    return [tidy];
  });
}

/** The values of the definition that differ between two versions, prompts aside, in the definition's order. */
export function definitionChanges(previous: Json | null | undefined, current: Json | null | undefined): DefinitionChange[] {
  return tidyReplacements(rawChanges(previous, current));
}

function rawChanges(previous: Json | null | undefined, current: Json | null | undefined): DefinitionChange[] {
  const changes: DefinitionChange[] = [];
  const keys = [...Object.keys(current ?? {}), ...Object.keys(previous ?? {}).filter((key) => !(key in (current ?? {})))];
  for (const key of keys) {
    if (SKIPPED.has(key)) continue;
    const before = previous?.[key];
    const after = current?.[key];
    if (SETS.has(key) && (Array.isArray(before) || Array.isArray(after))) {
      const was = (Array.isArray(before) ? before : []).map((entry) => JSON.stringify(entry));
      const is = (Array.isArray(after) ? after : []).map((entry) => JSON.stringify(entry));
      is.filter((entry) => !was.includes(entry)).forEach((entry) => changes.push({ path: [key], after: JSON.parse(entry) }));
      was.filter((entry) => !is.includes(entry)).forEach((entry) => changes.push({ path: [key], before: JSON.parse(entry) }));
      continue;
    }
    if (!(key in (previous ?? {}))) changes.push({ path: [key], after });
    else if (!(key in (current ?? {}))) changes.push({ path: [key], before });
    else compare(before, after, [key], changes);
  }
  return changes;
}

/** The profile of the chain a change adds or removes whole, if it is one: `{ role, profile, effort }`. */
export function wholeProfileChange(
  change: DefinitionChange,
  profileLabel: ProfileLabel = englishProfileLabel,
): { label: string; added: boolean; entry: Json } | null {
  const { path } = change;
  if (path.length !== 2 || path[0] !== 'profiles' || typeof path[1] !== 'number') return null;
  const added = !('before' in change);
  const entry = added ? change.after : change.before;
  if (!isObject(entry) || ('before' in change && 'after' in change)) return null;
  return { label: profileLabel(path[1]), added, entry };
}

/** `profiles › 0 › config` reads as `baseline › config`; the fallbacks are numbered from 1. */
export function formatChangePath(path: (string | number)[], profileLabel: ProfileLabel = englishProfileLabel): string {
  return path
    .map((segment, index) => {
      if (index === 1 && path[0] === 'profiles' && typeof segment === 'number') {
        return profileLabel(segment);
      }
      return String(segment);
    })
    .join(' › ');
}
