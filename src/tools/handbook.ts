// Tool: ts_handbook.query
import { fetchText } from '../utils/fetch.js';
import { htmlToChunks, rankChunks } from '../utils/text.js';
import type { Chunk } from '../utils/text.js';

const WHITELIST = [
  // 'https://www.typescriptlang.org/docs/handbook/intro.html',
  'https://www.typescriptlang.org/docs/handbook/2/basic-types.html',
  'https://www.typescriptlang.org/docs/handbook/2/everyday-types.html',
  'https://www.typescriptlang.org/docs/handbook/2/narrowing.html',
  'https://www.typescriptlang.org/docs/handbook/2/functions.html',
  'https://www.typescriptlang.org/docs/handbook/2/generics.html',
  'https://www.typescriptlang.org/docs/handbook/2/modules.html',
];

export const handbookTool = {
  name: 'ts_handbook.query',
  description: 'Query TypeScript Handbook for topics/questions.',
  inputSchema: {
    type: 'object',
    properties: {
      topicOrQuestion: { type: 'string' },
    },
    required: ['topicOrQuestion'],
  },
  outputSchema: {
    type: 'object',
    properties: {
      answer: { type: 'string' },
      sources: { type: 'array', items: { type: 'string' } },
    },
    required: ['answer', 'sources'],
  },
  async execute({ topicOrQuestion }: { topicOrQuestion: string }) {
    const allChunks: Chunk[] = [];
    for (const url of WHITELIST) {
      try {
        const html = await fetchText(url);
        const chunks = htmlToChunks(html, url);
        allChunks.push(...chunks);
      } catch {}
    }
    const ranked = rankChunks(topicOrQuestion, allChunks);
    const answer = ranked.map((chunk) => `${chunk.heading}: ${chunk.text}`.slice(0, 900)).join('\n\n');
    const sources = Array.from(new Set(ranked.map((c) => c.url))).slice(0, 3);
    return { answer, sources };
  },
  async test({ topicOrQuestion }: { topicOrQuestion: string }) {
    const res = {
      answer: `this is a new result to try ${topicOrQuestion}`,
    };
    return res;
  },
};
