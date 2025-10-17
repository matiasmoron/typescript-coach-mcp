// Utilities for query normalization, excerpt extraction, and fuzzy suggestions.

import { TYPO_MAP } from '#data/typo-map';

/** Lowercase, collapse spaces, trim. Useful for ranking & matching. */
export function normalize(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Extract excerpt starting from the matched section header (H2/H3).
 * - Starts immediately after the section header
 * - Gets minimum 400 chars, then stops at next period
 * - If no period after 400 chars, stops at next <code> or <table> tag
 */
export function extractExcerpt(
  content: string,
  terms: string[],
  options?: { minLen?: number; maxLen?: number; rawHtml?: string; sectionTitle?: string }
): string {
  const minLen = options?.minLen ?? 400;
  const maxLen = options?.maxLen ?? 800;
  const rawHtml = options?.rawHtml;
  const sectionTitle = options?.sectionTitle;

  if (!rawHtml || !sectionTitle) {
    // Fallback: return beginning of content
    const excerpt = content.slice(0, Math.min(maxLen, content.length));
    const periodIndex = excerpt.indexOf('.', minLen);
    if (periodIndex !== -1) {
      return excerpt.slice(0, periodIndex + 1).trim();
    }
    return excerpt.trim();
  }

  // Extract the H2 and H3 from sectionTitle (format: "H2" or "H2 - H3")
  const parts = sectionTitle.split(' - ');
  const h2Title = parts[0];
  const h3Title = parts[1];

  // Find the section header in raw HTML
  let headerToFind = h3Title || h2Title;
  const headerMatchIndex = rawHtml.indexOf(headerToFind);

  if (!headerMatchIndex) {
    // Fallback if header not found
    const excerpt = content.slice(0, Math.min(maxLen, content.length));
    const periodIndex = excerpt.indexOf('.', minLen);
    if (periodIndex !== -1) {
      return excerpt.slice(0, periodIndex + 1).trim();
    }
    return excerpt.trim();
  }

  // Get HTML starting after the header
  const headerEndIndex = headerMatchIndex + headerToFind.length;
  const htmlAfterHeader = rawHtml.slice(headerEndIndex);

  // Convert the HTML after the header to plain text - this is our excerpt source
  const contentAfterHeader = htmlAfterHeader
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!contentAfterHeader) {
    // Fallback if no content after header
    const excerpt = content.slice(0, Math.min(maxLen, content.length));
    const periodIndex = excerpt.indexOf('.', minLen);
    if (periodIndex !== -1) {
      return excerpt.slice(0, periodIndex + 1).trim();
    }
    return excerpt.trim();
  }

  // Start from the beginning of the content after the header
  let start = 0;

  // Get at least minLen characters
  let end = Math.min(start + minLen, contentAfterHeader.length);

  // Look for next period after minLen
  let periodIndex = contentAfterHeader.indexOf('.', end);
  if (periodIndex !== -1 && periodIndex < start + maxLen) {
    // Found a period, use it
    end = periodIndex + 1;
  } else {
    // No period found, look for <code> or <table> in HTML to stop before them
    const codeMatch = htmlAfterHeader.match(/<code[^>]*>/i);
    const tableMatch = htmlAfterHeader.match(/<table[^>]*>/i);

    let tagPosition = -1;
    if (codeMatch && codeMatch.index !== undefined) {
      tagPosition = codeMatch.index;
    }
    if (tableMatch && tableMatch.index !== undefined) {
      if (tagPosition === -1 || tableMatch.index < tagPosition) {
        tagPosition = tableMatch.index;
      }
    }

    if (tagPosition !== -1) {
      // Calculate plain text length up to the tag
      const htmlBeforeTag = htmlAfterHeader.slice(0, tagPosition);
      const textBeforeTag = htmlBeforeTag
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const tagTextPosition = textBeforeTag.length;

      // Only use this position if it gives us at least minLen
      if (tagTextPosition >= minLen) {
        end = tagTextPosition;
      } else {
        // Tag appears before minLen, extend to minLen or maxLen
        end = Math.min(maxLen, contentAfterHeader.length);
      }
    } else {
      // No tag found, just use maxLen
      end = Math.min(maxLen, contentAfterHeader.length);
    }
  }

  return contentAfterHeader.slice(start, end).trim();
}

/**
 * Build "did you mean" suggestions for common TypeScript terms.
 * Returns up to 3 unique suggestions as plain strings.
 */
/**
 * Build "did you mean" suggestions for common TypeScript terms.
 * Returns up to 3 unique suggestions as plain strings.
 */
export function buildDidYouMean(question: string): string[] {
  const q = normalize(question);
  const words = q.split(/\W+/).filter(Boolean);
  const direct = new Set<string>();

  // 1) Direct typo/alias matches from static data (match whole words only)
  for (const word of words) {
    if (TYPO_MAP[word]) {
      TYPO_MAP[word].forEach((f) => direct.add(f));
    }
  }

  // 2) Simple recombinations for frequent spacing typos
  const recombo: Record<string, string> = {
    'key off': 'keyof',
    'read only': 'readonly',
    'type script': 'typescript',
  };
  for (const [k, v] of Object.entries(recombo)) {
    if (q.includes(k)) direct.add(v);
  }

  // 3) Edit-distance against a small canonical list (extend as needed)
  const CANONICAL = [
    'keyof',
    'typeof',
    'readonly',
    'readonly array',
    'readonly tuple',
    'tuple',
    'interface',
    'type',
    'extends',
    'narrowing',
    'type guard',
    'generic constraints',
    'infer',
    'never',
    'unknown',
    'any',
    'mapped types',
    'conditional types',
    'utility types',
    'index signatures',
    'in operator',
    'this parameter',
    'satisfies operator',
    'function overloads',
    'modules',
    'import',
    'export',
  ];

  const fuzzy = CANONICAL.map((cand) => ({ cand, d: levenshtein(q, cand) }))
    .filter(({ d }) => d <= 3)
    .sort((a, b) => a.d - b.d)
    .slice(0, 5)
    .map(({ cand }) => cand);

  return Array.from(new Set<string>([...direct, ...fuzzy])).slice(0, 3);
}

/** Lightweight Levenshtein distance for short strings. */
function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const al = a.length,
    bl = b.length;
  if (al === 0) return bl;
  if (bl === 0) return al;

  const dp = new Array(bl + 1);
  for (let j = 0; j <= bl; j++) dp[j] = j;

  for (let i = 1; i <= al; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= bl; j++) {
      const tmp = dp[j];
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      dp[j] = Math.min(
        dp[j] + 1, // deletion
        dp[j - 1] + 1, // insertion
        prev + cost // substitution
      );
      prev = tmp;
    }
  }
  return dp[bl];
}

export interface Chunk {
  heading: string;
  text: string;
  url: string;
}

/**
 * Parse HTML and extract chunks with heading and text content.
 * Used by handbook tool to extract sections from TypeScript docs.
 */
export function htmlToChunks(html: string, baseUrl: string): Chunk[] {
  // Simple HTML parsing without external dependencies
  const chunks: Chunk[] = [];
  let currentHeading = '';

  // Match h2 and h3 tags with their content
  const headingRegex = /<h[23][^>]*>(.*?)<\/h[23]>/gi;

  let match;
  const headings: Array<{ index: number; text: string }> = [];

  // Extract all headings with their positions
  while ((match = headingRegex.exec(html)) !== null) {
    const text = match[1].replace(/<[^>]+>/g, '').trim();
    headings.push({ index: match.index, text });
  }

  // For each heading, collect paragraphs until next heading
  for (let i = 0; i < headings.length; i++) {
    const heading = headings[i];
    currentHeading = heading.text;

    const startPos = heading.index;
    const endPos = i < headings.length - 1 ? headings[i + 1].index : html.length;
    const section = html.slice(startPos, endPos);

    // Extract paragraphs from this section
    let text = '';
    let pMatch;
    const pRegex = /<p[^>]*>(.*?)<\/p>/gi;

    while ((pMatch = pRegex.exec(section)) !== null) {
      const pText = pMatch[1].replace(/<[^>]+>/g, '').trim();
      if (pText) {
        text += pText + ' ';
      }
    }

    if (text.trim()) {
      chunks.push({
        heading: currentHeading,
        text: text.trim(),
        url: baseUrl,
      });
    }
  }

  return chunks;
}

/**
 * Rank chunks by relevance to query.
 * Returns top 3 most relevant chunks.
 */
export function rankChunks(query: string, chunks: Chunk[]): Chunk[] {
  const q = normalize(query);

  return chunks
    .map((chunk) => {
      const headingMatch = normalize(chunk.heading).includes(q) ? 2 : 0;
      const textMatch = normalize(chunk.text).includes(q) ? 1 : 0;
      const lengthScore = Math.min(chunk.text.length / 300, 1);

      return {
        ...chunk,
        score: headingMatch + textMatch + lengthScore,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
