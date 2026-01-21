/**
 * NDJSON (Newline Delimited JSON) utilities for the event log
 */

export function serializeNdjson<T>(obj: T): string {
  return JSON.stringify(obj) + '\n';
}

export function parseNdjsonLine<T>(line: string): T | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  }
}

export function* parseNdjsonGenerator<T>(content: string): Generator<T> {
  const lines = content.split('\n');
  for (const line of lines) {
    const parsed = parseNdjsonLine<T>(line);
    if (parsed !== null) {
      yield parsed;
    }
  }
}

/**
 * Parse NDJSON content into an array of objects.
 * Throws on invalid JSON lines (unless line is empty/whitespace).
 */
export function parseNdjson<T>(content: string): T[] {
  const lines = content.split('\n');
  const results: T[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      results.push(JSON.parse(trimmed) as T);
    } catch (err) {
      throw new Error(`Invalid JSON in NDJSON: ${trimmed}`);
    }
  }
  return results;
}

export function parseNdjsonArray<T>(content: string): T[] {
  return parseNdjson<T>(content);
}

/**
 * Stringify an array of objects to NDJSON format.
 */
export function stringifyNdjson<T>(objects: T[]): string {
  if (objects.length === 0) return '';
  return objects.map((obj) => JSON.stringify(obj)).join('\n') + '\n';
}

/**
 * Append a single object to existing NDJSON content.
 */
export function appendNdjsonLine<T>(content: string, obj: T): string {
  const serialized = JSON.stringify(obj) + '\n';
  if (!content) return serialized;
  // Ensure content ends with newline before appending
  if (content.endsWith('\n')) {
    return content + serialized;
  }
  return content + '\n' + serialized;
}

export async function* parseNdjsonStream<T>(
  stream: AsyncIterable<string>
): AsyncGenerator<T> {
  let buffer = '';
  for await (const chunk of stream) {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const parsed = parseNdjsonLine<T>(line);
      if (parsed !== null) {
        yield parsed;
      }
    }
  }
  // Handle remaining buffer
  if (buffer.trim()) {
    const parsed = parseNdjsonLine<T>(buffer);
    if (parsed !== null) {
      yield parsed;
    }
  }
}
