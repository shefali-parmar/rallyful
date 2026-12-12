/** Loaded only by the dev server; the production build never includes this file. */
import type { AskResult, SearchResult } from './claude';

const wait = () => new Promise((r) => setTimeout(r, 300));

export async function devPreviewAnswer(prompt: string, onText?: (t: string) => void): Promise<AskResult> {
  let text: string;
  if (prompt.includes('<search_results>')) {
    text = JSON.stringify([
      {
        title: '[Dev preview] Sample climate rally',
        date: '2026-12-19',
        time: '12:00',
        location: 'Civic Center Plaza',
        kind: 'protest',
        causes: ['environment'],
        summary: 'Dev preview item, not real. Published, Claude reads live Tavily results here.',
        sourceUrl: 'https://example.org/dev-preview-event',
      },
    ]);
  } else {
    text =
      '[Dev preview — not from Claude] Good afternoon, Supervisors. My name is ____ and I live in District __. I’m here because this item matters to my neighbors and me. Please weigh the people who will live with this decision. Thank you.';
  }
  await wait();
  onText?.(text);
  return { ok: true, text };
}

export async function devPreviewSearch(): Promise<SearchResult> {
  await wait();
  return {
    ok: true,
    payload: { results: [{ url: 'https://example.org/dev-preview-event', title: 'Dev preview result', content: 'Climate rally Dec 19 at noon, Civic Center Plaza.' }] },
  };
}
