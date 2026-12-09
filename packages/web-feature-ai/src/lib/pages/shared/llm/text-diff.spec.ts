import { describe, expect, it } from 'vitest';
import { diffLines, diffStats, foldUnchanged } from './text-diff';

describe('diffLines', () => {
  it('keeps the unchanged lines, numbered on both sides', () => {
    const lines = diffLines('a\nb\nc', 'a\nb\nc');
    expect(lines.map((line) => line.op)).toEqual(['equal', 'equal', 'equal']);
    expect(lines[2]).toMatchObject({ beforeLine: 3, afterLine: 3 });
  });

  it('shows an inserted and a deleted line where they are', () => {
    const lines = diffLines('a\nb\nc', 'a\nc\nd');
    expect(lines.map((line) => `${line.op}:${line.text}`)).toEqual(['equal:a', 'removed:b', 'equal:c', 'added:d']);
    expect([lines[1].beforeLine, lines[1].afterLine]).toEqual([2, undefined]);
    expect([lines[3].beforeLine, lines[3].afterLine]).toEqual([undefined, 3]);
    expect(diffStats(lines)).toEqual({ added: 1, removed: 1 });
  });

  it('puts the removed lines of a change before the added ones', () => {
    const lines = diffLines('x\none\ntwo\ny', 'x\nuno\ndos\ny');
    expect(lines.map((line) => line.op)).toEqual(['equal', 'removed', 'removed', 'added', 'added', 'equal']);
  });

  it('compares a reworded line word by word', () => {
    const [removed, added] = diffLines('Never invent a figure.', 'Never invent a number.');
    expect(removed.segments).toEqual([
      { op: 'equal', text: 'Never invent a ' },
      { op: 'removed', text: 'figure' },
      { op: 'equal', text: '.' },
    ]);
    expect(added.segments).toEqual([
      { op: 'equal', text: 'Never invent a ' },
      { op: 'added', text: 'number' },
      { op: 'equal', text: '.' },
    ]);
  });

  it('pairs a reworded line with what it became, past a line inserted before it', () => {
    const lines = diffLines('x\nNever invent a figure.\ny', 'x\nAnswer in French.\nNever invent a number.\ny');
    const reworded = lines.find((line) => line.op === 'added' && line.text.startsWith('Never'));
    const inserted = lines.find((line) => line.op === 'added' && line.text.startsWith('Answer'));
    expect(reworded?.segments).toContainEqual({ op: 'added', text: 'number' });
    expect(inserted?.segments).toBeUndefined();
  });

  it('does not compare lines that share too little', () => {
    const [removed, added] = diffLines('You summarize long documents.', 'Answer in French only, please!');
    expect(removed.segments).toBeUndefined();
    expect(added.segments).toBeUndefined();
  });

  it('treats an empty side as no line at all', () => {
    expect(diffLines('', 'a\nb').map((line) => line.op)).toEqual(['added', 'added']);
    expect(diffLines('a', '').map((line) => line.op)).toEqual(['removed']);
  });
});

describe('foldUnchanged', () => {
  const text = (count: number, prefix: string) => Array.from({ length: count }, (_, i) => `${prefix}${i}`).join('\n');

  it('folds a long unchanged run, keeping three lines of context around each change', () => {
    const before = `${text(20, 'l')}\nold\n${text(20, 'm')}`;
    const after = `${text(20, 'l')}\nnew\n${text(20, 'm')}`;
    const chunks = foldUnchanged(diffLines(before, after));
    expect(chunks.map((chunk) => `${chunk.kind}:${chunk.lines.length}`)).toEqual([
      'folded:17',
      'lines:3',
      'lines:2',
      'lines:3',
      'folded:17',
    ]);
  });

  it('leaves a short unchanged run as it is', () => {
    const chunks = foldUnchanged(diffLines('a\nb\nc\nold', 'a\nb\nc\nnew'));
    expect(chunks.every((chunk) => chunk.kind === 'lines')).toBe(true);
  });
});
