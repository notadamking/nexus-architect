import { useEffect, useRef } from 'react';
import type { AgentView } from '@nexus/shared';
import { AtSign, Users, Brain, Sparkles, Zap, Code2 } from 'lucide-react';

// Agent type to icon mapping
const AGENT_TYPE_ICONS: Record<string, typeof Sparkles> = {
  'claude-code': Sparkles,
  'codex': Zap,
  'opencode': Code2,
};

interface MentionAutocompleteProps {
  suggestions: string[];
  selectedIndex: number;
  agents: AgentView[];
  onSelect: (mention: string) => void;
  onClose: () => void;
}

export function MentionAutocomplete({
  suggestions,
  selectedIndex,
  agents,
  onSelect,
  onClose,
}: MentionAutocompleteProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Handle click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  // Get icon and label for a suggestion
  const getSuggestionInfo = (suggestion: string): { icon: typeof AtSign; label: string; description: string } => {
    if (suggestion === '@all') {
      return {
        icon: Users,
        label: '@all',
        description: 'Send to all agents',
      };
    }

    if (suggestion === '@planner') {
      return {
        icon: Brain,
        label: '@planner',
        description: 'Send to planner agent',
      };
    }

    // Numeric index like @1, @2
    const numMatch = suggestion.match(/^@(\d+)$/);
    if (numMatch) {
      const index = parseInt(numMatch[1], 10) - 1;
      const agent = agents[index];
      if (agent) {
        const AgentIcon = AGENT_TYPE_ICONS[agent.type] || AtSign;
        return {
          icon: AgentIcon,
          label: suggestion,
          description: agent.name,
        };
      }
    }

    return {
      icon: AtSign,
      label: suggestion,
      description: '',
    };
  };

  if (suggestions.length === 0) return null;

  return (
    <div
      ref={containerRef}
      className="absolute bottom-full left-0 right-0 mb-2 bg-bg-elevated border border-border rounded-xl shadow-xl overflow-hidden animate-fade-in-up z-50"
    >
      <div className="max-h-[200px] overflow-y-auto">
        {suggestions.map((suggestion, index) => {
          const { icon: Icon, label, description } = getSuggestionInfo(suggestion);
          const isSelected = index === selectedIndex;

          return (
            <button
              key={suggestion}
              className={`flex items-center gap-3 w-full px-4 py-3 text-left transition-colors ${
                isSelected
                  ? 'bg-accent/15 text-text-primary'
                  : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
              }`}
              onClick={() => onSelect(suggestion)}
              onMouseEnter={() => {
                // Optional: could track hover index if desired
              }}
            >
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                isSelected ? 'bg-accent/20' : 'bg-bg-tertiary'
              }`}>
                <Icon size={14} className={isSelected ? 'text-accent' : 'text-text-muted'} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-medium">{label}</div>
                {description && (
                  <div className="text-[11px] text-text-muted truncate">{description}</div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
