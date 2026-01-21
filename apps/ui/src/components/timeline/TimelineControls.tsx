import { ZoomIn, ZoomOut, Play, RefreshCw } from "lucide-react";
import type { MouseEvent } from "react";

interface TimelineControlsProps {
  isLive: boolean;
  zoomLevel: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomToFit: () => void;
  onGoToLive: () => void;
}

// Wrapper to stop propagation and call handler
function handleClick(e: MouseEvent, handler: () => void) {
  e.stopPropagation();
  handler();
}

export function TimelineControls({
  isLive,
  zoomLevel,
  onZoomIn,
  onZoomOut,
  onZoomToFit,
  onGoToLive,
}: TimelineControlsProps) {
  return (
    <div
      className="flex items-center gap-1.5"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Zoom controls */}
      <div className="flex items-center gap-0.5 bg-bg-tertiary/80 backdrop-blur-sm rounded-md p-0.5 border border-border-subtle/50">
        <button
          className="p-1.5 rounded hover:bg-bg-hover text-text-muted hover:text-text-primary transition-colors"
          onClick={(e) => handleClick(e, onZoomOut)}
          title="Zoom out (Ctrl+Scroll)"
        >
          <ZoomOut size={14} />
        </button>
        <span className="px-2 text-[10px] font-mono text-text-secondary min-w-[44px] text-center tabular-nums">
          {(zoomLevel * 100).toFixed(0)}%
        </span>
        <button
          className="p-1.5 rounded hover:bg-bg-hover text-text-muted hover:text-text-primary transition-colors"
          onClick={(e) => handleClick(e, onZoomIn)}
          title="Zoom in (Ctrl+Scroll)"
        >
          <ZoomIn size={14} />
        </button>
      </div>

      {/* Fit to view */}
      <button
        className="p-1.5 rounded bg-bg-tertiary/80 backdrop-blur-sm border border-border-subtle/50 hover:bg-bg-hover text-text-muted hover:text-text-primary transition-colors"
        onClick={(e) => handleClick(e, onZoomToFit)}
        title="Fit all events"
      >
        <RefreshCw size={14} />
      </button>

      {/* Go to live */}
      {!isLive && (
        <button
          className="px-2.5 py-1.5 rounded bg-accent/20 hover:bg-accent/30 border border-accent/30 text-accent font-semibold text-[10px] flex items-center gap-1.5 transition-colors"
          onClick={(e) => handleClick(e, onGoToLive)}
          title="Jump to live"
        >
          <Play size={10} fill="currentColor" />
          LIVE
        </button>
      )}
    </div>
  );
}
