export async function fetchText(url: string): Promise<{ url: string; title: string; content: string; rawHtml: string }> {
  const res = await fetch(url);
  const html = await res.text();
  const { title, content, rawHtml } = extract(html);
  return { url, title, content, rawHtml };
}

function extract(html: string) {
  const titleMatch = html.match(/<title>(.*?)<\/title>/i);
  const title = titleMatch?.[1]?.replace(/\s+/g, ' ').trim() ?? 'TypeScript Docs';

  // Extract main content area (between main tags or article tags)
  let contentHtml = html;
  const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const articleMatch = html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);

  if (mainMatch) {
    contentHtml = mainMatch[1];
  } else if (articleMatch) {
    contentHtml = articleMatch[1];
  }

  // Remove common boilerplate patterns
  contentHtml = contentHtml
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ');

  // Clean up HTML
  let text = contentHtml
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Remove common boilerplate phrases
  const boilerplate = [
    'skip to main content',
    'typescript download docs handbook community playground tools',
    'was this page helpful?',
    'get started',
    'typescript: documentation -',
    'in en',
  ];

  for (const phrase of boilerplate) {
    const regex = new RegExp(phrase, 'gi');
    text = text.replace(regex, ' ');
  }

  // Clean up extra whitespace again
  text = text.replace(/\s+/g, ' ').trim();

  // Extract a cleaner title from the page if available
  const h1Match = contentHtml.match(/<h1[^>]*>(.*?)<\/h1>/i);
  if (h1Match) {
    const cleanTitle = h1Match[1]
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleanTitle && cleanTitle.length < 100) {
      return { title: cleanTitle, content: text, rawHtml: contentHtml };
    }
  }

  return { title, content: text, rawHtml: contentHtml };
}
