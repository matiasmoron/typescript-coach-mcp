import { runSearch } from '#services/search';

export async function routeTool(args: { tool: 'typescript-docs'; question: string }): Promise<string> {
  const { question } = args;
  const result = await runSearch(question);
  return renderMarkdown(result);
}

function renderMarkdown(payload: {
  query: string;
  results: Array<{ title: string; sectionTitle: string; url: string; summary: string; excerpt: string; codeSection?: string }>;
  source: 'typescript-handbook';
  confidence: number;
  didYouMean?: string[];
}) {
  const lines: string[] = [];
  lines.push(`🔎 TypeScript Docs — Ranked results`);
  lines.push(`Query: "${payload.query}"`);
  lines.push(`Results: ${payload.results.length}`);
  if (payload.didYouMean?.length) {
    lines.push(`Did you mean: ${payload.didYouMean.map((s) => `"${s}"`).join(', ')}`);
  }
  lines.push('');
  payload.results.forEach((r, i) => {
    lines.push(`#${i + 1} — ${r.title}`);
    if (r.sectionTitle) {
      lines.push(`Section: ${r.sectionTitle}`);
    }
    lines.push(`${r.summary}`);
    lines.push(`Link: ${r.url}`);
    lines.push('');
    lines.push(`Relevant excerpt:`);
    lines.push(r.excerpt);
    if (r.codeSection) {
      lines.push('');
      lines.push(`Code section:`);
      lines.push('```');
      lines.push(r.codeSection);
      lines.push('```');
    }
    lines.push('');
  });
  return lines.join('\n');
}
