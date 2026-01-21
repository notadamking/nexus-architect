import { useState, useRef, useEffect } from 'react';
import type { AgentView } from '@nexus/shared';

interface MessageInputProps {
  onSend: (content: string) => Promise<void>;
  agents: AgentView[];
}

export function MessageInput({ onSend, agents }: MessageInputProps) {
  const [content, setContent] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const suggestions = getSuggestions(content, agents);

  useEffect(() => {
    if (suggestions.length > 0) {
      setShowSuggestions(true);
      setSuggestionIndex(0);
    } else {
      setShowSuggestions(false);
    }
  }, [suggestions.length]);

  const handleSubmit = async () => {
    if (!content.trim() || sending) return;

    setSending(true);
    try {
      await onSend(content.trim());
      setContent('');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (showSuggestions && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSuggestionIndex((i) => (i + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSuggestionIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Tab' || e.key === 'Enter') {
        if (suggestions[suggestionIndex]) {
          e.preventDefault();
          applySuggestion(suggestions[suggestionIndex]);
          return;
        }
      }
      if (e.key === 'Escape') {
        setShowSuggestions(false);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const applySuggestion = (suggestion: string) => {
    const lastAtIndex = content.lastIndexOf('@');
    if (lastAtIndex >= 0) {
      setContent(content.slice(0, lastAtIndex) + suggestion + ' ');
    }
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  return (
    <div className="message-input-container">
      {showSuggestions && suggestions.length > 0 && (
        <div className="suggestions-dropdown">
          {suggestions.map((suggestion, index) => (
            <button
              key={suggestion}
              className={`suggestion-item ${index === suggestionIndex ? 'selected' : ''}`}
              onClick={() => applySuggestion(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <div className="input-row">
        <textarea
          ref={inputRef}
          className="message-textarea"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message... Use @agent to mention"
          rows={2}
          disabled={sending}
        />

        <button
          className="send-button"
          onClick={handleSubmit}
          disabled={!content.trim() || sending}
        >
          {sending ? '...' : 'Send'}
        </button>
      </div>

      <div className="input-hints">
        <span>@all to broadcast</span>
        <span>Shift+Enter for newline</span>
      </div>
    </div>
  );
}

function getSuggestions(content: string, agents: AgentView[]): string[] {
  const lastAtIndex = content.lastIndexOf('@');
  if (lastAtIndex < 0) return [];

  const afterAt = content.slice(lastAtIndex + 1).toLowerCase();
  if (afterAt.includes(' ')) return [];

  const suggestions = ['@all', ...agents.map((a) => `@${a.agentId}`)];

  if (!afterAt) return suggestions;

  return suggestions.filter((s) =>
    s.toLowerCase().startsWith('@' + afterAt)
  );
}
