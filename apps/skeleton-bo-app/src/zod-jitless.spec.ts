import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The CSP probe Zod runs with its JIT on is `new Function("")`. Constructions of Function are
 * counted while a schema is defined and parsed; ./zod-jitless is re-evaluated for each test.
 */
const countFunctionConstructions = async (setUp: () => Promise<void>) => {
  const RealFunction = globalThis.Function;
  let constructions = 0;
  globalThis.Function = new Proxy(RealFunction, {
    construct(target, args, newTarget) {
      constructions += 1;
      return Reflect.construct(target, args, newTarget);
    },
  });
  try {
    vi.resetModules();
    await setUp();
    const { z } = await import('zod');
    z.object({ id: z.string(), count: z.number() }).parse({ id: 'a', count: 1 });
  } finally {
    globalThis.Function = RealFunction;
  }
  return constructions;
};

afterEach(() => {
  vi.resetModules();
});

describe('zod-jitless', () => {
  it('keeps Zod from probing new Function (a CSP script-src violation)', async () => {
    expect(await countFunctionConstructions(() => import('./zod-jitless').then(() => undefined))).toBe(0);
  });

  it('control: with the JIT on, Zod does probe new Function', async () => {
    // zod is an external dependency: vi.resetModules() does not reload it, so the setting of the
    // test above is still in force. Turn the JIT back on explicitly, then restore it.
    const setJit = async (jitless: boolean) => (await import('zod')).z.config({ jitless });
    try {
      expect(await countFunctionConstructions(() => setJit(false).then(() => undefined))).toBeGreaterThan(0);
    } finally {
      await setJit(true);
    }
  });
});
