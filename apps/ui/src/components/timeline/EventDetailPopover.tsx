import type { AnyNexusEvent } from '@nexus/shared';
import { X } from 'lucide-react';

interface EventDetailPopoverProps {
  event: AnyNexusEvent | null;
  onClose: () => void;
  onNavigateToEntity?: (entityType: string, entityId: string) => void;
}

function formatTimestamp(ts: string): string {
  const date = new Date(ts);
  const base = date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const ms = date.getMilliseconds().toString().padStart(3, '0');
  return `${base}.${ms}`;
}

function getEventDetails(event: AnyNexusEvent): { key: string; value: string; link?: { type: string; id: string } }[] {
  const details: { key: string; value: string; link?: { type: string; id: string } }[] = [];
  const data = event.data as Record<string, unknown>;

  // Add common fields first
  if (data.taskId) {
    details.push({ key: 'Task ID', value: String(data.taskId), link: { type: 'task', id: String(data.taskId) } });
  }
  if (data.agentId) {
    details.push({ key: 'Agent ID', value: String(data.agentId), link: { type: 'agent', id: String(data.agentId) } });
  }
  if (data.messageId) {
    details.push({ key: 'Message ID', value: String(data.messageId) });
  }
  if (data.checkpointId) {
    details.push({ key: 'Checkpoint ID', value: String(data.checkpointId) });
  }

  // Event-specific details
  switch (event.type) {
    case 'TaskCreated':
      details.push({ key: 'Title', value: String(data.title) });
      if (data.phase) details.push({ key: 'Phase', value: String(data.phase) });
      break;

    case 'TaskStatusChanged':
      details.push({ key: 'Previous', value: String(data.previousStatus) });
      details.push({ key: 'New', value: String(data.newStatus) });
      if (data.reason) details.push({ key: 'Reason', value: String(data.reason) });
      break;

    case 'AgentSpawned':
      details.push({ key: 'Type', value: String(data.agentType) });
      if (data.pid) details.push({ key: 'PID', value: String(data.pid) });
      break;

    case 'AgentTerminated':
      details.push({ key: 'Reason', value: String(data.reason) });
      if (data.exitCode !== undefined) details.push({ key: 'Exit Code', value: String(data.exitCode) });
      break;

    case 'MessagePosted':
    case 'HumanMessagePosted':
      const content = String(data.content);
      details.push({ key: 'Content', value: content.length > 100 ? content.substring(0, 100) + '...' : content });
      break;

    case 'CheckpointCreated':
      details.push({ key: 'Commit', value: String(data.commitHash).substring(0, 8) });
      details.push({ key: 'Reason', value: String(data.reason) });
      break;

    case 'FileChanged':
      details.push({ key: 'Path', value: String(data.path) });
      details.push({ key: 'Operation', value: String(data.operation) });
      break;

    case 'ToolInvoked':
      details.push({ key: 'Tool', value: String(data.toolName) });
      details.push({ key: 'Type', value: String(data.toolType) });
      details.push({ key: 'Status', value: String(data.status) });
      break;

    case 'TimelineMarker':
      details.push({ key: 'Label', value: String(data.label) });
      details.push({ key: 'Type', value: String(data.markerType) });
      break;
  }

  return details;
}

export function EventDetailPopover({ event, onClose, onNavigateToEntity }: EventDetailPopoverProps) {
  if (!event) return null;

  const details = getEventDetails(event);

  return (
    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 bg-bg-elevated border border-border-subtle rounded-lg shadow-xl z-50 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border-subtle">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-text-primary">{event.type}</span>
          <span className="text-[10px] text-text-muted font-mono">#{event.seq}</span>
        </div>
        <button
          className="p-1 rounded hover:bg-bg-hover text-text-muted hover:text-text-primary transition-colors"
          onClick={onClose}
        >
          <X size={14} />
        </button>
      </div>

      {/* Content */}
      <div className="px-3 py-2 space-y-1.5 max-h-48 overflow-y-auto">
        {/* Timestamp */}
        <div className="flex justify-between text-[11px]">
          <span className="text-text-muted">Time</span>
          <span className="text-text-secondary font-mono">{formatTimestamp(event.ts)}</span>
        </div>

        {/* Actor */}
        <div className="flex justify-between text-[11px]">
          <span className="text-text-muted">Actor</span>
          <span className="text-text-secondary">
            {event.actor.kind === 'human' ? '👤' : event.actor.kind === 'agent' ? '🤖' : '🖥️'}{' '}
            {event.actor.id}
          </span>
        </div>

        {/* Divider */}
        <div className="border-t border-border-subtle my-1.5" />

        {/* Event-specific details */}
        {details.map(({ key, value, link }) => (
          <div key={key} className="flex justify-between text-[11px]">
            <span className="text-text-muted">{key}</span>
            {link && onNavigateToEntity ? (
              <button
                className="text-accent hover:underline truncate max-w-[160px]"
                onClick={() => onNavigateToEntity(link.type, link.id)}
              >
                {value}
              </button>
            ) : (
              <span className="text-text-secondary truncate max-w-[160px]" title={value}>
                {value}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
