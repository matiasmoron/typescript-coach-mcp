import { SYNONYMS, TOPIC_WEIGHTS } from '#data/synonyms';
import type { HandbookPage } from '#types/handbook';
import type { SearchResult } from '#types/search';
import { extractExcerpt, normalize } from '#utils/text';

export function semanticSearch(question: string, pages: HandbookPage[]): SearchResult[] {
  const query = normalize(question);
  const words = query.split(/\W+/).filter(Boolean);
  const originalTerms = words.filter((w) => w.length > 2); // skip short words like "vs"

  const expanded = [...words, ...words.flatMap((w) => SYNONYMS[w] || [])];

  // Calculate IDF (Inverse Document Frequency) for each term
  const documentFrequency = new Map<string, number>();
  for (const term of expanded) {
    let df = 0;
    for (const page of pages) {
      if (normalize(page.content).includes(term)) {
        df++;
      }
    }
    documentFrequency.set(term, df);
  }

  const results = pages.map((page) => {
    const content = normalize(page.content);
    const filename = page.url.split('/').pop() || '';
    let score = 0;

    // 1. TF-IDF scoring for individual terms
    for (const term of expanded) {
      const tf = occurrences(content, term);
      if (tf === 0) continue;

      const df = documentFrequency.get(term) || 1;
      const idf = Math.log(pages.length / df);
      score += tf * idf * 2; // TF-IDF with weight multiplier

      // Boost for title matches
      if (normalize(page.title).includes(term)) {
        score += 10; // Strong signal for title match
      }

      // Topic relevance boost
      for (const [topic, keys] of Object.entries(TOPIC_WEIGHTS)) {
        if (filename.includes(topic) && keys.includes(term)) {
          score += 8; // Strong topic signal
        }
      }
    }

    // 2. Phrase proximity scoring - all query terms close together
    if (originalTerms.length >= 2) {
      const phraseScore = calculatePhraseProximity(content, originalTerms);
      score += phraseScore * 20; // Very strong signal for phrase matches
    }

    // 3. Co-occurrence bonus - all terms present
    const termsPresent = originalTerms.filter((term) => content.includes(term)).length;
    if (termsPresent === originalTerms.length) {
      score += 30; // Massive boost when all query terms are present
    } else if (termsPresent >= 2) {
      score += termsPresent * 5; // Partial boost
    }

    // 4. Section header matching - look for content between header patterns
    const headerBoost = checkHeaderMatch(content, originalTerms);
    score += headerBoost * 25; // Very strong signal for header matches

    const sectionTitle = extractSectionTitle(page.rawHtml, expanded);
    const excerpt = extractExcerpt(content, expanded, {
      rawHtml: page.rawHtml,
      sectionTitle,
    });
    const codeSection = extractCodeSection(page.rawHtml, expanded);

    return {
      title: page.title,
      sectionTitle,
      link: page.url,
      score,
      excerpt,
      codeSection,
    };
  });

  return results
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

/**
 * Calculate how close together the query terms appear in the content.
 * Returns a score between 0 and 1, where 1 means all terms are very close.
 */
function calculatePhraseProximity(content: string, terms: string[]): number {
  const positions: number[][] = terms.map((term) => {
    const pos: number[] = [];
    let idx = content.indexOf(term);
    while (idx !== -1 && pos.length < 10) {
      // Limit to 10 occurrences per term
      pos.push(idx);
      idx = content.indexOf(term, idx + 1);
    }
    return pos;
  });

  // If any term is missing, no phrase match
  if (positions.some((p) => p.length === 0)) return 0;

  // Find the minimum distance between all terms
  let minDistance = Infinity;
  for (const pos1 of positions[0]) {
    let maxDist = 0;
    for (let i = 1; i < positions.length; i++) {
      const closestPos = positions[i].reduce((closest, pos) => {
        const dist = Math.abs(pos - pos1);
        return dist < Math.abs(closest - pos1) ? pos : closest;
      });
      maxDist = Math.max(maxDist, Math.abs(closestPos - pos1));
    }
    minDistance = Math.min(minDistance, maxDist);
  }

  // Convert distance to score (closer = higher score)
  // If terms are within 50 chars, score is high
  if (minDistance < 50) return 1.0;
  if (minDistance < 100) return 0.7;
  if (minDistance < 200) return 0.4;
  if (minDistance < 500) return 0.2;
  return 0.1;
}

/**
 * Check if query terms appear near section headers or in emphasized text.
 */
function checkHeaderMatch(content: string, terms: string[]): number {
  let score = 0;

  // Look for all terms appearing close together (within 100 chars)
  const contentLower = content.toLowerCase();
  let idx = 0;
  while (idx < content.length - 100) {
    const slice = contentLower.slice(idx, idx + 100);
    const matchCount = terms.filter((term) => slice.includes(term.toLowerCase())).length;

    if (matchCount === terms.length) {
      score += 1; // Found all terms together
    }
    idx += 50; // Sliding window
  }

  return score;
}

/**
 * Extract H2 and H3 section titles that are relevant to the query.
 * Returns them as "H2 - H3" format.
 */
function extractSectionTitle(html: string, terms: string[]): string {
  const h2Pattern = /<h2[^>]*>(.*?)<\/h2>/gi;
  const h3Pattern = /<h3[^>]*>(.*?)<\/h3>/gi;

  let currentH2 = '';
  let bestH2 = '';
  let bestH3 = '';
  let bestScore = 0;

  // Find all H2 headers
  const h2Matches = Array.from(html.matchAll(h2Pattern));

  for (const h2Match of h2Matches) {
    const h2Text = h2Match[1]
      .replace(/<[^>]+>/g, '')
      .trim()
      .toLowerCase();
    currentH2 = h2Match[1].replace(/<[^>]+>/g, '').trim();

    // Score this H2
    let h2Score = terms.filter((term) => h2Text.includes(term.toLowerCase())).length;

    if (h2Score > bestScore) {
      bestScore = h2Score;
      bestH2 = currentH2;
      bestH3 = '';
    }

    // Look for H3 after this H2 (before next H2)
    const h2Index = h2Match.index || 0;
    const nextH2Index = h2Matches[h2Matches.indexOf(h2Match) + 1]?.index || html.length;
    const sectionHtml = html.slice(h2Index, nextH2Index);

    const h3Matches = Array.from(sectionHtml.matchAll(h3Pattern));
    for (const h3Match of h3Matches) {
      const h3Text = h3Match[1]
        .replace(/<[^>]+>/g, '')
        .trim()
        .toLowerCase();
      const h3Clean = h3Match[1].replace(/<[^>]+>/g, '').trim();

      let h3Score = terms.filter((term) => h3Text.includes(term.toLowerCase())).length;
      const combinedScore = h2Score + h3Score;

      if (combinedScore > bestScore) {
        bestScore = combinedScore;
        bestH2 = currentH2;
        bestH3 = h3Clean;
      }
    }
  }

  if (bestH2 && bestH3) {
    return `${bestH2} - ${bestH3}`;
  } else if (bestH2) {
    return bestH2;
  }

  return '';
}

/**
 * Extract code blocks or tables that appear near the query terms.
 */
function extractCodeSection(html: string, terms: string[]): string | undefined {
  const normalized = html.toLowerCase();

  // Find positions of query terms in HTML
  const termPositions: number[] = [];
  for (const term of terms) {
    let idx = normalized.indexOf(term.toLowerCase());
    while (idx !== -1 && termPositions.length < 10) {
      termPositions.push(idx);
      idx = normalized.indexOf(term.toLowerCase(), idx + 1);
    }
  }

  if (termPositions.length === 0) return undefined;

  // Sort positions
  termPositions.sort((a, b) => a - b);

  // For each term position, look for nearby code or table
  for (const pos of termPositions) {
    // Look forward and backward for <code> or <table>
    const searchStart = Math.max(0, pos - 500);
    const searchEnd = Math.min(html.length, pos + 2000);
    const searchHtml = html.slice(searchStart, searchEnd);

    // Find code blocks
    const codeMatch = searchHtml.match(/<code[^>]*>([\s\S]*?)<\/code>/i);
    if (codeMatch) {
      const codeContent = codeMatch[1]
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .trim();

      if (codeContent.length > 20) {
        return codeContent;
      }
    }

    // Find tables
    const tableMatch = searchHtml.match(/<table[^>]*>([\s\S]*?)<\/table>/i);
    if (tableMatch) {
      // Extract table content more carefully
      const tableHtml = tableMatch[0];
      const rows = Array.from(tableHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi));
      const tableText: string[] = [];

      for (const row of rows) {
        const cells = Array.from(row[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi));
        const rowText = cells
          .map((cell) => cell[1].replace(/<[^>]+>/g, '').trim())
          .filter(Boolean)
          .join(' | ');
        if (rowText) {
          tableText.push(rowText);
        }
      }

      if (tableText.length > 0) {
        return tableText.join('\n');
      }
    }
  }

  return undefined;
}

function occurrences(text: string, term: string) {
  if (!term) return 0;
  let count = 0;
  let idx = text.indexOf(term);
  while (idx !== -1) {
    count++;
    idx = text.indexOf(term, idx + term.length);
  }
  return count;
}
