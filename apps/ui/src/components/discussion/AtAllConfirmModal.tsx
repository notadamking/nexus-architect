import { Megaphone, AlertTriangle, Bot, X } from 'lucide-react';
import type { AgentView } from '@nexus/shared';

interface AtAllConfirmModalProps {
  message: string;
  activeAgents: AgentView[];
  onConfirm: () => void;
  onCancel: () => void;
}

export function AtAllConfirmModal({
  message,
  activeAgents,
  onConfirm,
  onCancel,
}: AtAllConfirmModalProps) {
  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-[4px] flex items-center justify-center z-[1000] animate-fade-in"
      onClick={onCancel}
    >
      <div
        className="bg-bg-secondary border border-border rounded-lg shadow-lg w-full max-w-[480px] animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
          <h3 className="flex items-center gap-2 text-[15px] font-semibold text-text-primary">
            <Megaphone size={18} className="text-accent" />
            Broadcast to All Agents
          </h3>
          <button
            className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
            onClick={onCancel}
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="flex items-start gap-3 px-4 py-3 bg-amber/10 border border-amber/20 rounded-lg">
            <AlertTriangle size={18} className="text-amber shrink-0 mt-0.5" />
            <p className="text-[13px] text-amber leading-relaxed">
              This message will be sent to {activeAgents.length} active agents.
              This may interrupt their current work.
            </p>
          </div>

          <div>
            <h4 className="text-[12px] font-semibold text-text-muted uppercase tracking-wide mb-3">
              Impacted Agents
            </h4>
            <ul className="space-y-2">
              {activeAgents.map((agent) => (
                <li
                  key={agent.agentId}
                  className="flex items-center justify-between px-4 py-2.5 bg-bg-tertiary rounded-lg"
                >
                  <span className="flex items-center gap-2 text-[13px] font-medium text-text-primary">
                    <Bot size={14} className="text-text-secondary" />
                    {agent.agentId}
                  </span>
                  {agent.currentTask && (
                    <span className="text-[11px] text-text-muted px-2 py-1 bg-bg-elevated rounded">
                      Working on: {agent.currentTask.slice(0, 20)}...
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-[12px] font-semibold text-text-muted uppercase tracking-wide mb-3">
              Message
            </h4>
            <div className="px-4 py-3 bg-bg-tertiary rounded-lg">
              <p className="text-[13px] text-text-primary leading-relaxed">{message}</p>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 px-5 py-4 border-t border-border-subtle bg-bg-tertiary rounded-b-lg">
          <button
            className="px-4 py-2.5 text-[13px] font-medium bg-bg-secondary border border-border text-text-secondary rounded-lg hover:bg-bg-primary hover:text-text-primary transition-colors"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            className="px-4 py-2.5 text-[13px] font-medium bg-accent hover:bg-accent-dark text-white rounded-lg transition-colors"
            onClick={onConfirm}
          >
            Send to All
          </button>
        </div>
      </div>
    </div>
  );
}
