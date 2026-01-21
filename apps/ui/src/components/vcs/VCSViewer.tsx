import { useState } from 'react';
import { Hand, CheckCircle, Circle, Clock, MapPin, GitCommit, X, History, Plus } from 'lucide-react';
import { useStore, type CheckpointViewEntry } from '../../store/index.js';

export function VCSViewer() {
  const checkpoints = useStore((s) => s.views.checkpoints);
  const sendCommand = useStore((s) => s.sendCommand);
  const isHistoricalView = useStore((s) => s.views.isHistoricalView);
  const enterHistoricalView = useStore((s) => s.enterHistoricalView);
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<CheckpointViewEntry | null>(null);
  const [showDiff, setShowDiff] = useState(false);

  const handleCreateCheckpoint = async () => {
    await sendCommand({
      type: 'checkpoint:create',
    });
  };

  const handleViewDiff = (checkpoint: CheckpointViewEntry) => {
    setSelectedCheckpoint(checkpoint);
    setShowDiff(true);
  };

  const handleTimeTravel = (checkpoint: CheckpointViewEntry) => {
    enterHistoricalView(checkpoint.checkpointId);
  };

  const getReasonIcon = (reason: string) => {
    switch (reason) {
      case 'manual':
        return <Hand size={14} />;
      case 'task_complete':
        return <CheckCircle size={14} />;
      case 'green':
        return <Circle size={14} fill="currentColor" className="text-emerald" />;
      case 'time_based':
        return <Clock size={14} />;
      default:
        return <MapPin size={14} />;
    }
  };

  const getReasonLabel = (reason: string) => {
    switch (reason) {
      case 'manual':
        return 'Manual';
      case 'task_complete':
        return 'Task Complete';
      case 'green':
        return 'Green Build';
      case 'time_based':
        return 'Auto';
      default:
        return reason;
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-4 border-b border-border-subtle">
        <h3 className="text-[14px] font-semibold text-text-primary">Version Control</h3>
        <button
          className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-accent hover:bg-accent/10 rounded-md transition-colors"
          onClick={handleCreateCheckpoint}
        >
          <Plus size={14} />
          Checkpoint
        </button>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-3">
        {checkpoints.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-8">
            <GitCommit size={32} className="text-text-muted mb-4" />
            <p className="text-[13px] text-text-muted">No checkpoints yet. Create one to save your progress.</p>
          </div>
        ) : (
          checkpoints.map((checkpoint) => (
            <div
              key={checkpoint.checkpointId}
              className={`p-4 rounded-lg bg-bg-tertiary border cursor-pointer transition-all ${
                selectedCheckpoint?.checkpointId === checkpoint.checkpointId
                  ? 'border-accent bg-accent/5'
                  : 'border-transparent hover:bg-bg-hover'
              }`}
              onClick={() => setSelectedCheckpoint(checkpoint)}
            >
              <div className="flex items-center gap-2 text-[12px] text-text-muted mb-2">
                <span className="text-text-secondary">{getReasonIcon(checkpoint.reason)}</span>
                <span className="font-medium">{getReasonLabel(checkpoint.reason)}</span>
                <span className="ml-auto text-[11px]">
                  {new Date(checkpoint.timestamp).toLocaleString()}
                </span>
              </div>

              <div className="flex items-center gap-2 mb-2">
                <span
                  className="text-[11px] font-mono text-accent px-2 py-0.5 bg-accent/10 rounded"
                  title={checkpoint.commitHash}
                >
                  {checkpoint.commitHash.slice(0, 8)}
                </span>
              </div>

              {checkpoint.description && (
                <p className="text-[13px] text-text-secondary mb-3">{checkpoint.description}</p>
              )}

              <div className="flex gap-2">
                <button
                  className="px-3 py-1.5 text-[12px] font-medium bg-bg-elevated text-text-secondary hover:text-text-primary hover:bg-bg-hover rounded-md transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleViewDiff(checkpoint);
                  }}
                >
                  View Diff
                </button>
                <button
                  className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium bg-accent/10 text-accent hover:bg-accent/20 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleTimeTravel(checkpoint);
                  }}
                  disabled={isHistoricalView}
                  title={isHistoricalView ? 'Already in historical view' : 'View this checkpoint (read-only)'}
                >
                  <History size={12} />
                  Time Travel
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {showDiff && selectedCheckpoint && (
        <DiffModal
          checkpoint={selectedCheckpoint}
          onClose={() => setShowDiff(false)}
        />
      )}
    </div>
  );
}

interface DiffModalProps {
  checkpoint: CheckpointViewEntry;
  onClose: () => void;
}

function DiffModal({ checkpoint, onClose }: DiffModalProps) {
  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-[4px] flex items-center justify-center z-[1000] animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-bg-secondary border border-border rounded-lg shadow-lg w-full max-w-[600px] animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
          <h3 className="text-[15px] font-semibold text-text-primary">Checkpoint Diff</h3>
          <button
            className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex items-center gap-4 px-5 py-3 bg-bg-tertiary border-b border-border-subtle">
          <span className="text-[12px] font-mono text-accent px-2 py-1 bg-accent/10 rounded">
            {checkpoint.commitHash}
          </span>
          <span className="text-[12px] text-text-muted">
            {new Date(checkpoint.timestamp).toLocaleString()}
          </span>
        </div>

        <div className="p-5">
          <p className="text-[13px] text-text-muted text-center py-8">
            Diff viewer would show changes from this commit.
            <br />
            Run <code className="px-2 py-1 bg-bg-tertiary rounded text-text-secondary">git show {checkpoint.commitHash.slice(0, 8)}</code> for details.
          </p>
        </div>

        <div className="flex justify-end px-5 py-4 border-t border-border-subtle bg-bg-tertiary rounded-b-lg">
          <button
            className="px-4 py-2 text-[13px] font-medium bg-bg-secondary border border-border text-text-secondary rounded-lg hover:bg-bg-primary hover:text-text-primary transition-colors"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
