import { ZoomIn, ZoomOut, Maximize2, Minimize2, Play, RefreshCw } from 'lucide-react';

interface TimelineControlsProps {
  isExpanded: boolean;
  isLive: boolean;
  zoomLevel: number;
  onToggleExpand: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomToFit: () => void;
  onGoToLive: () => void;
}

export function TimelineControls({
  isExpanded,
  isLive,
  zoomLevel,
  onToggleExpand,
  onZoomIn,
  onZoomOut,
  onZoomToFit,
  onGoToLive,
}: TimelineControlsProps) {
  return (
    <div className="flex items-center gap-1.5">
      {/* Zoom controls */}
      <div className="flex items-center gap-0.5 bg-bg-tertiary rounded-md p-0.5">
        <button
          className="p-1 rounded hover:bg-bg-hover text-text-muted hover:text-text-primary transition-colors"
          onClick={onZoomOut}
          title="Zoom out"
        >
          <ZoomOut size={14} />
        </button>
        <span className="px-1.5 text-[10px] font-mono text-text-secondary min-w-[40px] text-center">
          {(zoomLevel * 100).toFixed(0)}%
        </span>
        <button
          className="p-1 rounded hover:bg-bg-hover text-text-muted hover:text-text-primary transition-colors"
          onClick={onZoomIn}
          title="Zoom in"
        >
          <ZoomIn size={14} />
        </button>
      </div>

      {/* Fit to view */}
      <button
        className="p-1.5 rounded bg-bg-tertiary hover:bg-bg-hover text-text-muted hover:text-text-primary transition-colors"
        onClick={onZoomToFit}
        title="Fit to view"
      >
        <RefreshCw size={14} />
      </button>

      {/* Go to live */}
      {!isLive && (
        <button
          className="px-2 py-1 rounded bg-accent/20 hover:bg-accent/30 text-accent font-medium text-[10px] flex items-center gap-1 transition-colors"
          onClick={onGoToLive}
          title="Go to live"
        >
          <Play size={10} fill="currentColor" />
          LIVE
        </button>
      )}

      {/* Expand/Collapse */}
      <button
        className="p-1.5 rounded bg-bg-tertiary hover:bg-bg-hover text-text-muted hover:text-text-primary transition-colors"
        onClick={onToggleExpand}
        title={isExpanded ? 'Collapse timeline' : 'Expand timeline'}
      >
        {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
      </button>
    </div>
  );
}
