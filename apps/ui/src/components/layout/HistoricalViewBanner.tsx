import { useStore } from '../../store';
import { Clock, X } from 'lucide-react';

export function HistoricalViewBanner() {
  const isHistoricalView = useStore((s) => s.views.isHistoricalView);
  const historicalCheckpointId = useStore((s) => s.views.historicalCheckpointId);
  const checkpoints = useStore((s) => s.views.checkpoints);
  const exitHistoricalView = useStore((s) => s.exitHistoricalView);

  if (!isHistoricalView) {
    return null;
  }

  const checkpoint = checkpoints.find((c) => c.checkpointId === historicalCheckpointId);
  const label = checkpoint
    ? `Viewing checkpoint from ${new Date(checkpoint.timestamp).toLocaleString()}`
    : `Viewing historical snapshot`;

  return (
    <div className="flex items-center justify-between gap-3 py-[10px] px-4 bg-gradient-to-br from-[#1a365d] to-[#2c5282] border-b-2 border-[#4299e1] text-[#bee3f8]">
      <div className="flex items-center gap-3">
        <Clock size={18} className="text-[#90cdf4] animate-pulse-slow" />
        <span className="font-semibold text-[14px] text-white bg-[rgba(66,153,225,0.3)] py-1 px-[10px] rounded">
          Historical View (Read-Only)
        </span>
        <span className="text-[13px] text-[#bee3f8]">{label}</span>
      </div>
      <button
        className="flex items-center gap-[6px] py-[6px] px-3 bg-[#4299e1] border-none rounded text-white text-[13px] font-medium cursor-pointer transition-colors duration-200 hover:bg-[#3182ce]"
        onClick={exitHistoricalView}
      >
        <X size={14} />
        Return to Live View
      </button>
    </div>
  );
}
