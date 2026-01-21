import type { AgentView } from '@nexus/shared';

export interface ParsedMention {
  type: 'index' | 'planner' | 'all' | 'agent';
  resolvedIds: string[];
  original: string;
}

/**
 * Parse @ mentions in a message and resolve them to agent IDs.
 *
 * Patterns:
 * - `@1`, `@2`, etc. → resolve by agent index (1-based)
 * - `@planner` → resolve to planner ID
 * - `@all` → all agent IDs
 * - `@<agentId>` → direct agent ID match
 */
export function parseMentions(
  content: string,
  agents: AgentView[],
  plannerId: string | null
): ParsedMention[] {
  const mentions: ParsedMention[] = [];
  // Match @word patterns (word can be alphanumeric, dash, or underscore)
  const mentionRegex = /@([a-zA-Z0-9_-]+)/g;
  let match: RegExpExecArray | null;

  while ((match = mentionRegex.exec(content)) !== null) {
    const mentionText = match[1];
    const original = match[0];

    // Check for @all - includes all agents AND the planner
    if (mentionText.toLowerCase() === 'all') {
      const allIds = agents.map((a) => a.agentId);
      // Include planner in @all
      if (plannerId) {
        allIds.push(plannerId);
      }
      mentions.push({
        type: 'all',
        resolvedIds: allIds,
        original,
      });
      continue;
    }

    // Check for @planner
    if (mentionText.toLowerCase() === 'planner') {
      if (plannerId) {
        mentions.push({
          type: 'planner',
          resolvedIds: [plannerId],
          original,
        });
      }
      continue;
    }

    // Check for numeric index @1, @2, etc.
    const numericMatch = /^(\d+)$/.exec(mentionText);
    if (numericMatch) {
      const index = parseInt(numericMatch[1], 10) - 1; // Convert to 0-based
      if (index >= 0 && index < agents.length) {
        mentions.push({
          type: 'index',
          resolvedIds: [agents[index].agentId],
          original,
        });
      }
      continue;
    }

    // Check for direct agent ID match
    const matchedAgent = agents.find((a) => a.agentId === mentionText);
    if (matchedAgent) {
      mentions.push({
        type: 'agent',
        resolvedIds: [matchedAgent.agentId],
        original,
      });
    }
  }

  return mentions;
}

/**
 * Get mention suggestions based on the query string after @.
 * Returns suggestions like ["@all", "@planner", "@1", "@2", ...].
 */
export function getMentionSuggestions(
  query: string,
  agents: AgentView[],
  hasPlanner: boolean
): string[] {
  const suggestions: string[] = [];
  const lowerQuery = query.toLowerCase();

  // Static suggestions
  if ('all'.startsWith(lowerQuery)) {
    suggestions.push('@all');
  }
  if (hasPlanner && 'planner'.startsWith(lowerQuery)) {
    suggestions.push('@planner');
  }

  // Agent index suggestions @1, @2, etc.
  agents.forEach((agent, index) => {
    const indexStr = String(index + 1);
    if (indexStr.startsWith(query) || query === '') {
      suggestions.push(`@${indexStr}`);
    }
  });

  // Also allow matching by agent name
  agents.forEach(({ name }, index) => {
    const lowerName = name.toLowerCase();
    if (lowerName.includes(lowerQuery) && lowerQuery !== '') {
      const indexStr = String(index + 1);
      if (!suggestions.includes(`@${indexStr}`)) {
        suggestions.push(`@${indexStr}`);
      }
    }
  });

  return suggestions;
}

/**
 * Strip all @ mentions from a message, returning the clean text.
 * For example: "@1 hello @all world" → "hello world"
 */
export function stripMentions(content: string): string {
  // Remove @word patterns and clean up extra whitespace
  return content
    .replace(/@[a-zA-Z0-9_-]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
