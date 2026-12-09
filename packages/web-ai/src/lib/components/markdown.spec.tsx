import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
// Markdown lives in web-components (outside its index, so that only the packages rendering
// markdown load streamdown); it is tested here, where the chat renders with it.
import { Markdown } from '@skeleton/web-components/markdown';

const renderMarkdown = (text: string) => render(<Markdown>{text}</Markdown>).container;

describe('Markdown', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it('blocks an image from another origin, in markdown or in raw HTML', () => {
    const container = renderMarkdown(
      '![logo](https://attacker.example/beacon.png?leak=1)\n\n<img src="https://attacker.example/raw.png" alt="raw">',
    );

    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('[Image blocked: logo]');
  });

  it('keeps an image from the app or its API', () => {
    const container = renderMarkdown(
      `![app](${window.location.origin}/a.png) ![api](https://api.example.test/media/b.png) ![relative](/c.png)`,
    );

    expect([...container.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toEqual([
      `${window.location.origin}/a.png`,
      'https://api.example.test/media/b.png',
      '/c.png',
    ]);
  });

  it('keeps links to other sites, but not script links', () => {
    const container = renderMarkdown(
      '[site](https://customer.example/pricing) [x](javascript:alert(1))',
    );

    // Streamdown renders a link as a button that asks before leaving the app.
    const links = [...container.querySelectorAll('[data-streamdown="link"]')];
    expect(links.map((link) => link.textContent)).toEqual(['site']);
    expect(container.textContent).toContain('x [blocked]');
  });

  it('still strips event handlers from raw HTML', () => {
    const container = renderMarkdown('<p onclick="alert(1)">hi</p>');

    expect(container.querySelector('[onclick]')).toBeNull();
    expect(container.textContent).toContain('hi');
  });
});

