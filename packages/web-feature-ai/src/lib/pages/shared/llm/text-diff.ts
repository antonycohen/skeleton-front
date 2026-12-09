export type DiffOp = 'equal' | 'added' | 'removed';

/** A part of a changed line: what the other side also has (`equal`), or what only this side has. */
export interface DiffSegment {
  op: DiffOp;
  text: string;
}

export interface DiffLine {
  op: DiffOp;
  text: string;
  /** 1-based, in the text before; absent on an added line. */
  beforeLine?: number;
  /** 1-based, in the text after; absent on a removed line. */
  afterLine?: number;
  /** On a changed line paired with its counterpart: which words changed. */
  segments?: DiffSegment[];
}

/** Above this many cells the LCS table is not built: the texts show as wholly replaced. */
const MAX_CELLS = 4_000_000;
/** A removed and an added line are shown word by word only when they share this much of their text. */
const MIN_SHARED = 0.4;

/** The longest common subsequence of `a` and `b`, as the ops that turn `a` into `b`. */
function lcsOps<T>(a: T[], b: T[]): DiffOp[] {
  const n = a.length;
  const m = b.length;
  if (n * m > MAX_CELLS) {
    return [...a.map((): DiffOp => 'removed'), ...b.map((): DiffOp => 'added')];
  }
  // lengths[i * (m + 1) + j] = LCS length of a[i..] and b[j..]
  const lengths = new Uint32Array((n + 1) * (m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lengths[i * (m + 1) + j] =
        a[i] === b[j]
          ? lengths[(i + 1) * (m + 1) + j + 1] + 1
          : Math.max(lengths[(i + 1) * (m + 1) + j], lengths[i * (m + 1) + j + 1]);
    }
  }
  const ops: DiffOp[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push('equal');
      i++;
      j++;
    } else if (lengths[(i + 1) * (m + 1) + j] >= lengths[i * (m + 1) + j + 1]) {
      ops.push('removed');
      i++;
    } else {
      ops.push('added');
      j++;
    }
  }
  while (i++ < n) ops.push('removed');
  while (j++ < m) ops.push('added');
  return ops;
}

/** Words, runs of spaces and single punctuation marks: what a changed line is compared on. */
const tokenize = (line: string) => line.match(/\w+|\s+|[^\w\s]/gu) ?? [];

/** The two sides of a changed line, word by word; `null` when they share too little to be worth it. */
function wordSegments(before: string, after: string): [DiffSegment[], DiffSegment[]] | null {
  const a = tokenize(before);
  const b = tokenize(after);
  const ops = lcsOps(a, b);
  const left: DiffSegment[] = [];
  const right: DiffSegment[] = [];
  const push = (side: DiffSegment[], op: DiffOp, text: string) => {
    const last = side[side.length - 1];
    if (last?.op === op) last.text += text;
    else side.push({ op, text });
  };
  let shared = 0;
  let i = 0;
  let j = 0;
  for (const op of ops) {
    if (op === 'equal') {
      shared += a[i].length;
      push(left, 'equal', a[i++]);
      push(right, 'equal', b[j++]);
    } else if (op === 'removed') {
      push(left, 'removed', a[i++]);
    } else {
      push(right, 'added', b[j++]);
    }
  }
  return shared >= MIN_SHARED * Math.max(before.length, after.length) ? [left, right] : null;
}

/** Above this many removed × added lines in one run, lines are paired by rank only. */
const MAX_PAIRINGS = 400;

/**
 * Gives a removed line and the added line it became their word-level segments. Each removed line
 * takes, among the added lines after the last one taken, the closest one (most text shared), so a
 * line inserted before a reworded one does not take its place.
 */
function pairChangedLines(removed: DiffLine[], added: DiffLine[]) {
  if (removed.length * added.length > MAX_PAIRINGS) {
    for (let k = 0; k < Math.min(removed.length, added.length); k++) {
      const segments = wordSegments(removed[k].text, added[k].text);
      if (segments) [removed[k].segments, added[k].segments] = segments;
    }
    return;
  }
  let from = 0;
  for (const line of removed) {
    let best: { index: number; segments: [DiffSegment[], DiffSegment[]]; shared: number } | null = null;
    for (let index = from; index < added.length; index++) {
      const segments = wordSegments(line.text, added[index].text);
      if (!segments) continue;
      const shared = segments[0].filter((segment) => segment.op === 'equal').reduce((sum, segment) => sum + segment.text.length, 0);
      if (!best || shared > best.shared) best = { index, segments, shared };
    }
    if (best) {
      [line.segments, added[best.index].segments] = best.segments;
      from = best.index + 1;
    }
  }
}

/**
 * The line-by-line changes from `before` to `after`. In each run of changes the removed lines come
 * first, then the added ones; a removed line and the added line closest to it are compared word by
 * word when they are close enough (a reworded sentence of a long prompt paragraph).
 */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before === '' ? [] : before.split('\n');
  const b = after === '' ? [] : after.split('\n');
  const ops = lcsOps(a, b);

  const lines: DiffLine[] = [];
  let removed: DiffLine[] = [];
  let added: DiffLine[] = [];
  const flush = () => {
    pairChangedLines(removed, added);
    lines.push(...removed, ...added);
    removed = [];
    added = [];
  };

  let i = 0;
  let j = 0;
  for (const op of ops) {
    if (op === 'equal') {
      flush();
      lines.push({ op, text: a[i], beforeLine: i + 1, afterLine: j + 1 });
      i++;
      j++;
    } else if (op === 'removed') {
      removed.push({ op, text: a[i], beforeLine: i + 1 });
      i++;
    } else {
      added.push({ op, text: b[j], afterLine: j + 1 });
      j++;
    }
  }
  flush();
  return lines;
}

export function diffStats(lines: DiffLine[]): { added: number; removed: number } {
  return {
    added: lines.filter((line) => line.op === 'added').length,
    removed: lines.filter((line) => line.op === 'removed').length,
  };
}

/** A diff for display: the changed lines with `context` lines around them; longer unchanged runs fold. */
export type DiffChunk = { kind: 'lines'; lines: DiffLine[] } | { kind: 'folded'; lines: DiffLine[] };

export function foldUnchanged(lines: DiffLine[], context = 3): DiffChunk[] {
  const chunks: DiffChunk[] = [];
  let start = 0;
  while (start < lines.length) {
    let end = start;
    const equal = lines[start].op === 'equal';
    while (end < lines.length && (lines[end].op === 'equal') === equal) end++;
    const run = lines.slice(start, end);
    const head = start === 0 ? 0 : context;
    const tail = end === lines.length ? 0 : context;
    if (equal && run.length > head + tail + 2) {
      if (head) chunks.push({ kind: 'lines', lines: run.slice(0, head) });
      chunks.push({ kind: 'folded', lines: run.slice(head, run.length - tail) });
      if (tail) chunks.push({ kind: 'lines', lines: run.slice(run.length - tail) });
    } else {
      chunks.push({ kind: 'lines', lines: run });
    }
    start = end;
  }
  return chunks;
}
