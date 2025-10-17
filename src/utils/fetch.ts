// src/utils/fetchText.ts
import { request } from 'undici';

/**
 * Fetches raw text content from a URL.
 * Designed for retrieving TypeScript Handbook pages (HTML or MDX).
 * Throws detailed errors for network or HTTP failures.
 */
export async function fetchText(url: string): Promise<string> {
  try {
    const { body, statusCode } = await request(url);

    if (statusCode !== 200) {
      throw new Error(`HTTP ${statusCode} when fetching ${url}`);
    }

    const text = await body.text();
    return text;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to fetch ${url}: ${message}`);
  }
}
