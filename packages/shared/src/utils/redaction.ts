/**
 * Secret redaction utilities
 */

const REDACTED_PLACEHOLDER = '[REDACTED]';

export function createRedactor(patterns: string[]): (text: string) => string {
  const regexes = patterns.map((pattern) => {
    try {
      // If pattern looks like a regex, compile it
      if (pattern.includes('\\') || pattern.includes('[') || pattern.includes('(')) {
        return new RegExp(pattern, 'gi');
      }
      // Otherwise treat as literal string to find
      return new RegExp(escapeRegex(pattern) + '[\\s]*[=:][\\s]*["\']?[^"\'\\s\\n]+', 'gi');
    } catch {
      // Fallback to literal match
      return new RegExp(escapeRegex(pattern), 'gi');
    }
  });

  return (text: string): string => {
    let result = text;
    for (const regex of regexes) {
      result = result.replace(regex, REDACTED_PLACEHOLDER);
    }
    return result;
  };
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function containsSecrets(text: string, patterns: string[]): boolean {
  const redactor = createRedactor(patterns);
  return redactor(text) !== text;
}

export function redactObject<T extends Record<string, unknown>>(
  obj: T,
  redactor: (text: string) => string
): T {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      result[key] = redactor(value);
    } else if (Array.isArray(value)) {
      result[key] = value.map((item) =>
        typeof item === 'string'
          ? redactor(item)
          : typeof item === 'object' && item !== null
            ? redactObject(item as Record<string, unknown>, redactor)
            : item
      );
    } else if (typeof value === 'object' && value !== null) {
      result[key] = redactObject(value as Record<string, unknown>, redactor);
    } else {
      result[key] = value;
    }
  }
  return result as T;
}
