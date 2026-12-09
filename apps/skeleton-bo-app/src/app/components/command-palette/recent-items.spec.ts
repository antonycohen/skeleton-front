import { beforeEach, describe, expect, it } from 'vitest';
import type { ReadAdminSearchHit } from '@skeleton/core-api-models';
import { forgetRecentItems, MAX_RECENT_ITEMS, readRecentItems, RECENT_ITEMS_KEY, rememberRecentItem } from './recent-items';

class MemoryStorage implements Storage {
  private values = new Map<string, string>();
  get length() {
    return this.values.size;
  }
  clear() {
    this.values.clear();
  }
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  key(index: number) {
    return [...this.values.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

const workspace = (id: string, title = `Workspace ${id}`): ReadAdminSearchHit => ({ kind: 'workspace', id, title, subtitle: 'Acme' });

let storage: MemoryStorage;
beforeEach(() => {
  storage = new MemoryStorage();
});

describe('recent items', () => {
  it('puts the last opened first, each record once', () => {
    rememberRecentItem(workspace('a'), storage);
    rememberRecentItem(workspace('b'), storage);
    rememberRecentItem(workspace('a', 'Renamed'), storage);

    expect(readRecentItems(storage).map((item) => [item.id, item.title])).toEqual([
      ['a', 'Renamed'],
      ['b', 'Workspace b'],
    ]);
  });

  it('keeps the newest few only', () => {
    for (let index = 0; index < MAX_RECENT_ITEMS + 3; index++) rememberRecentItem(workspace(`p${index}`), storage);

    const items = readRecentItems(storage);
    expect(items).toHaveLength(MAX_RECENT_ITEMS);
    expect(items[0].id).toBe(`p${MAX_RECENT_ITEMS + 2}`);
  });

  it('reads nothing from a damaged or foreign value, and forgets on demand', () => {
    storage.setItem(RECENT_ITEMS_KEY, '{not json');
    expect(readRecentItems(storage)).toEqual([]);

    storage.setItem(RECENT_ITEMS_KEY, JSON.stringify([{ kind: 'invoice', id: 'x' }, workspace('ok'), 'junk']));
    expect(readRecentItems(storage).map((item) => item.id)).toEqual(['ok']);

    // A title React could not render would break the palette at each opening.
    storage.setItem(RECENT_ITEMS_KEY, JSON.stringify([{ ...workspace('bad'), title: { text: 'x' } }, workspace('ok')]));
    expect(readRecentItems(storage).map((item) => item.id)).toEqual(['ok']);

    forgetRecentItems(storage);
    expect(readRecentItems(storage)).toEqual([]);
  });

  it('survives a storage that refuses every call', () => {
    const refusing = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    } as unknown as Storage;

    expect(readRecentItems(refusing)).toEqual([]);
    expect(rememberRecentItem(workspace('a'), refusing).map((item) => item.id)).toEqual(['a']);
    expect(() => forgetRecentItems(refusing)).not.toThrow();
  });
});
