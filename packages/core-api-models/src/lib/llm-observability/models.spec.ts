import { describe, expect, it } from 'vitest';
import { parseLlmRunPayload } from './models';

describe('parseLlmRunPayload', () => {
  it('reads the recorder shape: messages with their tool calls, the tools used, the output', () => {
    const payload = parseLlmRunPayload({
      messages: [
        { role: 'system', text: 'You are…' },
        {
          role: 'assistant',
          text: '',
          tool_calls: [{ id: 't1', name: 'fetch_page', arguments: '{"url":"https://acme.com"}' }],
        },
        { role: 'tool', text: '', responses: [{ id: 't1', name: 'fetch_page', data: '<html>' }] },
      ],
      options: { temperature: 0.2 },
      output_schema: { type: 'object' },
      tool_calls: [{ tool: 'fetch_page', url: 'https://acme.com', outcome: 'ok', response: '<html>' }],
      output: '{"name":"Acme"}',
    });

    expect(payload?.messages).toHaveLength(3);
    expect(payload?.messages[1].tool_calls?.[0].name).toBe('fetch_page');
    expect(payload?.messages[2].responses?.[0].data).toBe('<html>');
    expect(payload?.toolCalls[0].url).toBe('https://acme.com');
    expect(payload?.options).toEqual({ temperature: 0.2 });
    expect(payload?.outputSchema).toEqual({ type: 'object' });
    expect(payload?.output).toBe('{"name":"Acme"}');
  });

  // The recorder's shape is not a contract: a page must not fail on a payload that drifted.
  it('drops what does not match instead of throwing', () => {
    const payload = parseLlmRunPayload({ messages: [{ role: 'user', text: 'Hi' }, 'oops', { text: 3 }], tool_calls: 'none' });

    expect(payload?.messages).toEqual([{ role: 'user', text: 'Hi' }]);
    expect(payload?.toolCalls).toEqual([]);
    expect(payload?.output).toBeNull();
  });

  it('is null without a payload (not stored, or not asked for)', () => {
    expect(parseLlmRunPayload(null)).toBeNull();
  });
});
