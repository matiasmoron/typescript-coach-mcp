import { HANDBOOK_PAGES } from '#core/config';
import { TYPO_MAP } from '#data/typo-map';
import { fetchText } from '#services/handbook';
import { semanticSearch } from '#utils/rank';
import { buildDidYouMean } from '#utils/text';

export async function runSearch(question: string) {
  const pages = await Promise.all(
    HANDBOOK_PAGES.map(async (url) => {
      try {
        return await fetchText(url);
      } catch {
        return { url, title: url, content: '', rawHtml: '' };
      }
    })
  );

  // Apply typo corrections to improve search quality
  const correctedQuestion = applyTypoCorrections(question);

  const ranked = semanticSearch(
    correctedQuestion,
    pages.map((p) => ({ url: p.url, title: p.title, content: p.content, rawHtml: p.rawHtml }))
  );

  /* The line `const dym = buildDidYouMean(question);` is calling a function named `buildDidYouMean`
  with the `question` parameter and storing the result in the constant `dym`. This function is
  likely responsible for generating suggestions or corrections for the input question based on some
  logic or algorithm. The purpose of this function is to provide a "Did You Mean" (DYM) feature,
  which suggests alternative or corrected queries that the user might have intended to search for. */
  const dym = buildDidYouMean(question);

  return {
    query: question,
    results: ranked.map((r) => ({
      title: r.title,
      sectionTitle: r.sectionTitle,
      url: r.link,
      summary: createSummary(r.title, r.link),
      excerpt: r.excerpt,
      codeSection: r.codeSection,
    })),
    source: 'typescript-handbook' as const,
    confidence: Math.min(0.99, ranked[0]?.score ? 0.7 + Math.min(0.3, ranked[0].score / 100) : 0.4),
    didYouMean: dym.length ? dym : undefined,
  };
}

/**
 * Create a concise summary from the page title and URL context.
 * This gives users a quick overview without duplicating the excerpt.
 */
function createSummary(title: string, url: string): string {
  // Extract the topic from the URL (e.g., "everyday-types" from the URL)
  const urlParts = url.split('/');
  const filename = urlParts[urlParts.length - 1]?.replace('.html', '') || '';
  const topic = filename
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  // Create a concise description
  if (topic && topic !== title) {
    return `${title} — Covers ${topic.toLowerCase()} in TypeScript`;
  }

  return `${title} — TypeScript Handbook reference`;
}

function smartSummarize(text: string, query: string): string {
  // Split into sentences or logical chunks
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 20);
  const queryTerms = query
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 2); // Skip short words like "vs", "or"

  if (sentences.length === 0) {
    return text.slice(0, 200).trim() + (text.length > 200 ? '…' : '');
  }

  // Find sentence with best combination of:
  // 1. Most query terms present
  // 2. Terms closest together
  let bestSentence = sentences[0];
  let bestScore = -1;

  for (const sentence of sentences) {
    const lowerSentence = sentence.toLowerCase();
    const matches = queryTerms.filter((term) => lowerSentence.includes(term)).length;

    // Score: prioritize sentences with more matching terms
    let score = matches * 10;

    // Bonus if all terms are present
    if (matches === queryTerms.length) {
      score += 20;
    }

    // Bonus for shorter sentences (terms are closer together)
    if (sentence.length < 150 && matches > 0) {
      score += 5;
    }

    if (score > bestScore) {
      bestScore = score;
      bestSentence = sentence;
    }
  }

  const summary = bestSentence.trim();
  return summary.slice(0, 250).trim() + (summary.length > 250 ? '…' : '');
}

function applyTypoCorrections(question: string): string {
  let corrected = question.toLowerCase();
  const words = corrected.split(/\W+/);

  // Apply typo corrections from TYPO_MAP (match whole words only)
  for (let i = 0; i < words.length; i++) {
    if (TYPO_MAP[words[i]]) {
      // Replace with the first correction
      const replacement = TYPO_MAP[words[i]][0];
      corrected = corrected.replace(new RegExp(`\\b${words[i]}\\b`, 'g'), replacement);
    }
  }

  return corrected;
}

function summarize(text: string) {
  return text.slice(0, 220).trim() + (text.length > 220 ? '…' : '');
}
