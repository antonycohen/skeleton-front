import { act, renderHook } from '@testing-library/react';
import { useRecordForm } from '@skeleton/web-form';
import { useFieldArray, useWatch } from 'react-hook-form';
import { describe, expect, it } from 'vitest';

// The hook is web-form's, which has no test target of its own: it is tested here, in the back office
// whose record forms (a workspace's profile, a product group's) use it.

type Values = { name: string; domain: string; tags: string[]; actions: { type: string }[] };
type Props = { id?: string; values?: Values; wholeForm?: boolean };

const record = (changes: Partial<Values> = {}): Values => ({
  name: 'Acme',
  domain: 'acme.com',
  tags: ['a', 'b'],
  actions: [{ type: 'first' }, { type: 'second' }],
  ...changes,
});

function open(initialProps: Props) {
  return renderHook(
    ({ id, values, wholeForm }: Props) => {
      const { form, markSaved } = useRecordForm<Values>(
        { defaultValues: { name: '', domain: '', tags: [], actions: [] } },
        { id, values, wholeForm },
      );
      const watchedName = useWatch({ control: form.control, name: 'name' });
      const { fields } = useFieldArray({ control: form.control, name: 'actions' });
      const { isDirty, dirtyFields } = form.formState;
      return { form, rows: fields.map((field) => field.type), markSaved, watchedName, isDirty, dirty: Object.keys(dirtyFields) };
    },
    { initialProps },
  );
}

describe('useRecordForm', () => {
  it('holds a record already there from the first render, for useWatch too', () => {
    const { result, rerender } = open({ id: '1', values: record() });
    expect(result.current.watchedName).toBe('Acme');
    expect(result.current.isDirty).toBe(false);

    rerender({ id: '1', values: record({ name: 'Renamed' }) });
    expect(result.current.watchedName).toBe('Renamed');
  });

  it('loads the record, then follows it while nothing is edited', () => {
    const { result, rerender } = open({ id: '1' });
    expect(result.current.form.getValues('name')).toBe('');

    rerender({ id: '1', values: record() });
    expect(result.current.form.getValues()).toEqual(record());
    expect(result.current.rows).toEqual(['first', 'second']);

    rerender({ id: '1', values: record({ name: 'Renamed', actions: [{ type: 'only' }] }) });
    expect(result.current.form.getValues('name')).toBe('Renamed');
    expect(result.current.rows).toEqual(['only']);
    expect(result.current.isDirty).toBe(false);
  });

  it('keeps the fields edited, a list as a whole, and refreshes the others', () => {
    const { result, rerender } = open({ id: '1', values: record() });
    act(() => {
      result.current.form.setValue('name', 'Mine', { shouldDirty: true });
      result.current.form.setValue('tags', ['mine', 'b'], { shouldDirty: true });
    });

    rerender({ id: '1', values: record({ name: 'Theirs', domain: 'new.com', tags: ['new', 'a', 'b'] }) });

    expect(result.current.form.getValues()).toEqual(
      record({ name: 'Mine', domain: 'new.com', tags: ['mine', 'b'] }),
    );
    expect(result.current.dirty.sort()).toEqual(['name', 'tags']);
  });

  it('has no edit left once saved, so that a later save does not send an old one again', () => {
    const { result, rerender } = open({ id: '1', values: record() });
    act(() => result.current.form.setValue('name', 'Saved', { shouldDirty: true }));
    act(() => result.current.markSaved('1'));
    expect(result.current.form.getValues('name')).toBe('Saved');
    expect(result.current.dirty).toEqual([]);

    // The values from before the save, rendered again: not taken back.
    rerender({ id: '1', values: record() });
    expect(result.current.form.getValues('name')).toBe('Saved');

    rerender({ id: '1', values: record({ name: 'Changed by a colleague' }) });
    expect(result.current.form.getValues('name')).toBe('Changed by a colleague');
    expect(result.current.isDirty).toBe(false);
  });

  it('never moves an edit to another record, loaded or still loading', () => {
    const { result, rerender } = open({ id: '1', values: record() });
    act(() => result.current.form.setValue('name', 'Edit of 1', { shouldDirty: true }));

    rerender({ id: '2', values: undefined });
    // Empty, not record 1 as saved: a save meanwhile would write it to record 2
    expect(result.current.form.getValues()).toEqual({ name: '', domain: '', tags: [], actions: [] });
    expect(result.current.watchedName).toBe('');
    expect(result.current.rows).toEqual([]);
    expect(result.current.isDirty).toBe(false);

    rerender({ id: '2', values: record({ name: 'Second' }) });
    act(() => result.current.form.setValue('name', 'Edit of 2', { shouldDirty: true }));
    rerender({ id: '1', values: record() });
    expect(result.current.form.getValues()).toEqual(record());
    expect(result.current.isDirty).toBe(false);
  });

  it('empties a record loaded after the first render too, when another one is asked for', () => {
    const { result, rerender } = open({ id: '1' });
    rerender({ id: '1', values: record() });
    rerender({ id: '2', values: undefined });
    expect(result.current.form.getValues()).toEqual({ name: '', domain: '', tags: [], actions: [] });
    expect(result.current.isDirty).toBe(false);
  });

  it('leaves the edits of the record shown alone when another one’s save ends', () => {
    const { result, rerender } = open({ id: '1', values: record() });
    rerender({ id: '2', values: record({ name: 'Second' }) });
    act(() => result.current.form.setValue('name', 'Edit of 2', { shouldDirty: true }));

    act(() => result.current.markSaved('1'));

    expect(result.current.dirty).toEqual(['name']);
  });

  it('wholeForm: keeps everything while a field is edited, then takes the latest values', () => {
    const { result, rerender } = open({ id: '1', values: record(), wholeForm: true });
    act(() => result.current.form.setValue('name', 'Mine', { shouldDirty: true }));

    const theirs = record({ domain: 'new.com', actions: [{ type: 'new' }, { type: 'first' }, { type: 'second' }] });
    rerender({ id: '1', values: theirs, wholeForm: true });
    expect(result.current.form.getValues()).toEqual(record({ name: 'Mine' }));
    expect(result.current.rows).toEqual(['first', 'second']);

    act(() => result.current.form.setValue('name', 'Acme', { shouldDirty: true }));
    expect(result.current.form.getValues()).toEqual(theirs);
    expect(result.current.rows).toEqual(['new', 'first', 'second']);
  });

  it('wholeForm: a save does not bring back the values that were waiting', () => {
    const { result, rerender } = open({ id: '1', values: record(), wholeForm: true });
    act(() => result.current.form.setValue('name', 'Mine', { shouldDirty: true }));
    rerender({ id: '1', values: record({ name: 'Theirs' }), wholeForm: true });

    act(() => result.current.markSaved('1'));
    expect(result.current.form.getValues('name')).toBe('Mine');
    expect(result.current.isDirty).toBe(false);

    rerender({ id: '1', values: record({ name: 'Mine', domain: 'after.com' }), wholeForm: true });
    expect(result.current.form.getValues('domain')).toBe('after.com');
  });
});
