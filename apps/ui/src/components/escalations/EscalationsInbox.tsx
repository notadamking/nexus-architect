import { Hand, AlertTriangle, XCircle, HelpCircle, AlertCircle, CheckCircle, Bot } from 'lucide-react';
import { useStore, type EscalationItem } from '../../store/index.js';

export function EscalationsInbox() {
  const escalations = useStore((s) => s.views.escalations);

  const pendingEscalations = escalations.filter((e) => !e.resolved);
  const resolvedEscalations = escalations.filter((e) => e.resolved);

  const getTypeIcon = (type: EscalationItem['type']) => {
    switch (type) {
      case 'approval':
        return <Hand size={16} className="text-amber" />;
      case 'conflict':
        return <AlertTriangle size={16} className="text-error" />;
      case 'error':
        return <XCircle size={16} className="text-error" />;
      case 'question':
        return <HelpCircle size={16} className="text-accent" />;
      default:
        return <AlertCircle size={16} className="text-text-muted" />;
    }
  };

  const getTypeLabel = (type: EscalationItem['type']) => {
    switch (type) {
      case 'approval':
        return 'Needs Approval';
      case 'conflict':
        return 'Conflict';
      case 'error':
        return 'Error';
      case 'question':
        return 'Question';
      default:
        return type;
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-4 border-b border-border-subtle">
        <h3 className="text-[14px] font-semibold text-text-primary">Escalations</h3>
        {pendingEscalations.length > 0 && (
          <span className="px-2 py-0.5 text-[11px] font-semibold bg-error text-white rounded-full">
            {pendingEscalations.length}
          </span>
        )}
      </div>

      <div className="flex-1 overflow-auto p-4">
        {pendingEscalations.length === 0 && resolvedEscalations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-8">
            <CheckCircle size={32} className="text-emerald mb-4" />
            <p className="text-[13px] text-text-muted">No escalations. Everything is running smoothly!</p>
          </div>
        ) : (
          <div className="space-y-6">
            {pendingEscalations.length > 0 && (
              <div>
                <h4 className="text-[12px] font-semibold text-text-muted uppercase tracking-wide mb-3">
                  Pending
                </h4>
                <div className="space-y-3">
                  {pendingEscalations.map((escalation) => (
                    <EscalationCard
                      key={escalation.id}
                      escalation={escalation}
                      getTypeIcon={getTypeIcon}
                      getTypeLabel={getTypeLabel}
                    />
                  ))}
                </div>
              </div>
            )}

            {resolvedEscalations.length > 0 && (
              <div>
                <h4 className="text-[12px] font-semibold text-text-muted uppercase tracking-wide mb-3">
                  Recently Resolved
                </h4>
                <div className="space-y-3">
                  {resolvedEscalations.slice(0, 5).map((escalation) => (
                    <EscalationCard
                      key={escalation.id}
                      escalation={escalation}
                      getTypeIcon={getTypeIcon}
                      getTypeLabel={getTypeLabel}
                      isResolved
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface EscalationCardProps {
  escalation: EscalationItem;
  getTypeIcon: (type: EscalationItem['type']) => React.ReactNode;
  getTypeLabel: (type: EscalationItem['type']) => string;
  isResolved?: boolean;
}

function EscalationCard({
  escalation,
  getTypeIcon,
  getTypeLabel,
  isResolved,
}: EscalationCardProps) {
  return (
    <div className={`p-4 rounded-lg bg-bg-tertiary ${isResolved ? 'opacity-60' : ''} transition-opacity`}>
      <div className="flex items-center gap-2 text-[12px] text-text-muted mb-2">
        <span>{getTypeIcon(escalation.type)}</span>
        <span className="font-medium">{getTypeLabel(escalation.type)}</span>
        <span className="ml-auto text-[11px]">
          {new Date(escalation.timestamp).toLocaleTimeString()}
        </span>
      </div>

      <p className="text-[14px] font-medium text-text-primary mb-1">{escalation.title}</p>
      <p className="text-[13px] text-text-secondary leading-relaxed mb-3">{escalation.description}</p>

      <div className="flex flex-wrap gap-2">
        {escalation.agentId && (
          <span className="flex items-center gap-1.5 text-[11px] text-text-muted px-2 py-1 bg-bg-elevated rounded">
            <Bot size={12} />
            {escalation.agentId}
          </span>
        )}
        {escalation.taskId && (
          <span className="text-[11px] font-mono text-text-muted px-2 py-1 bg-bg-elevated rounded">
            Task: {escalation.taskId.slice(0, 8)}
          </span>
        )}
      </div>
    </div>
  );
}
