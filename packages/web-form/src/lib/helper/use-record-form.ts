import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { dequal } from 'dequal';
import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type Path,
  type PathValue,
  type UseFormProps,
  type UseFormReturn,
} from 'react-hook-form';

type Loaded<T> = {
  recordId: string;
  /** The record's values last taken into the form. */
  values: T;
  /** What the form held when it was last without edits (loaded or saved): a field differing from it is edited. */
  base: T;
};

type RecordOptions<T> = {
  id: string | null | undefined;
  /** The form's values for the record; undefined while it loads. */
  values: T | undefined;
  /**
   * Keep the whole form as it is while any field is edited, instead of refreshing the other fields.
   * For a form with a `useFieldArray`: its rows must not be put back one refresh later.
   */
  wholeForm?: boolean;
};

/**
 * A form filled with a record that is read again while the form is open (on focus, by polling), in
 * place of react-hook-form's `values`, which drops every unsaved edit when the record changed:
 *
 * - the fields edited keep their edit (a list counts as one field), the others are refreshed, so that
 *   saving does not put an older value back. Not `keepDirtyValues`: it merges a list row by row, and
 *   a field saved once stays edited;
 * - another record replaces everything: an edit never moves from one record to the next. While it
 *   loads, the form is back to `defaultValues` (empty), never the previous record's values.
 *
 * Call the returned `markSaved` with the id of the record once saved: the form then has no edit, and
 * takes the record's next values. It does nothing when the form shows another record by then.
 */
export function useRecordForm<T extends FieldValues>(
  // Required: the form a record switch empties to
  props: Omit<UseFormProps<T>, 'values' | 'defaultValues'> & { defaultValues: DefaultValues<T> },
  { id: recordId, values, wholeForm = false }: RecordOptions<T>,
): { form: UseFormReturn<T>; markSaved: (savedId: string) => void } {
  // A record already there (cached) is in the form from the first render: filled by the effect below
  // alone, a `useWatch` called after this hook would miss it, and keep the empty default.
  const [defaultValues] = useState(() => (values as DefaultValues<T> | undefined) ?? props.defaultValues);
  // The caller's empty form, kept from the first render: `reset()` alone would go back to the last
  // record's values, which a reset to a record makes the defaults
  const [emptyValues] = useState(() => props.defaultValues);
  const form = useForm<T>({ ...props, defaultValues });
  const loaded = useRef<Loaded<T> | null>(null);
  const latest = useRef<T | undefined>(undefined);
  const { reset, setValue, getValues } = form;
  // Read for its subscription too: values kept waiting (`wholeForm`) are taken once the edits are undone
  const { isDirty } = form.formState;

  // A layout effect: the form is never painted with another record's values
  useLayoutEffect(() => {
    latest.current = values;
    if (loaded.current && loaded.current.recordId !== recordId) {
      loaded.current = null;
      reset(emptyValues as T);
    }
    if (!recordId || !values) return;
    const previous = loaded.current;
    if (previous && dequal(values, previous.values)) return;

    const current = structuredClone(getValues());
    const edited = previous ? Object.keys(values).filter((name) => !dequal(current[name], previous.base[name])) : [];
    if (wholeForm && edited.length > 0) return;

    loaded.current = { recordId, values, base: values };
    reset(values, { keepFieldsRef: true });
    for (const name of edited) {
      setValue(name as Path<T>, current[name] as PathValue<T, Path<T>>, { shouldDirty: true });
    }
  }, [recordId, values, wholeForm, isDirty, emptyValues, reset, setValue, getValues]);

  const markSaved = useCallback(
    (savedId: string) => {
      const previous = loaded.current;
      if (previous?.recordId !== savedId) return;
      const base = structuredClone(getValues());
      loaded.current = { recordId: savedId, values: latest.current ?? previous.values, base };
      reset(base, { keepFieldsRef: true });
    },
    [getValues, reset],
  );

  return { form, markSaved };
}
