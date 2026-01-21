import { useCallback, useRef, useState, useMemo } from 'react';

interface PlayheadProps {
  position: number; // 0-1 percentage position
  isLive: boolean;
  trackLabelWidth: number;
  currentTime?: number; // Current timestamp for display
  onSeek?: (position: number) => void;
}

// Format time for playhead tooltip
function formatPlayheadTime(timestamp: number): string {
  const date = new Date(timestamp);
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const seconds = date.getSeconds().toString().padStart(2, '0');
  const ms = date.getMilliseconds().toString().padStart(3, '0');
  return `${hours}:${minutes}:${seconds}.${ms}`;
}

export function Playhead({ position, isLive, trackLabelWidth, currentTime, onSeek }: PlayheadProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (!onSeek) return;
      e.preventDefault();
      setIsDragging(true);

      const handleMouseMove = (moveEvent: MouseEvent) => {
        if (!containerRef.current) return;

        const rect = containerRef.current.getBoundingClientRect();
        const x = moveEvent.clientX - rect.left - trackLabelWidth;
        const width = rect.width - trackLabelWidth;

        const newPosition = Math.max(0, Math.min(1, x / width));
        onSeek(newPosition);
      };

      const handleMouseUp = () => {
        setIsDragging(false);
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    },
    [onSeek, trackLabelWidth]
  );

  // Calculate left position accounting for track label width
  const leftPosition = useMemo(() => {
    // Position within the timeline area (after track labels)
    return `calc(${trackLabelWidth}px + ${position} * (100% - ${trackLabelWidth}px))`;
  }, [position, trackLabelWidth]);

  return (
    <div ref={containerRef} className="absolute inset-0 pointer-events-none z-20">
      {/* Main playhead group */}
      <div
        className="absolute top-0 bottom-0 pointer-events-auto"
        style={{ left: leftPosition }}
      >
        {/* Playhead line - bright and prominent */}
        <div
          className={`absolute top-0 bottom-0 w-0.5 cursor-ew-resize transition-all duration-100 ${
            isDragging
              ? 'bg-accent shadow-[0_0_8px_rgba(0,255,204,0.6)]'
              : 'bg-accent/90 hover:bg-accent hover:shadow-[0_0_6px_rgba(0,255,204,0.4)]'
          }`}
          style={{ transform: 'translateX(-50%)' }}
          onMouseDown={handleMouseDown}
        >
          {/* Drop shadow for contrast */}
          <div className="absolute inset-0 w-px bg-black/30 translate-x-px" />
        </div>

        {/* Triangular head at top - NLE style scrubber */}
        <div
          className={`absolute -top-1 left-1/2 -translate-x-1/2 cursor-ew-resize transition-all duration-100 ${
            isDragging ? 'scale-110' : 'hover:scale-105'
          }`}
          onMouseDown={handleMouseDown}
          style={{
            width: 0,
            height: 0,
            borderLeft: '6px solid transparent',
            borderRight: '6px solid transparent',
            borderTop: isLive ? '10px solid rgb(0, 255, 204)' : '10px solid rgb(0, 220, 180)',
            filter: isDragging
              ? 'drop-shadow(0 0 4px rgba(0, 255, 204, 0.8))'
              : 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.3))',
          }}
        />

        {/* Live indicator badge */}
        {isLive && (
          <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-sm text-[9px] font-bold bg-accent text-bg-primary shadow-lg shadow-accent/30 animate-pulse">
            LIVE
          </div>
        )}

        {/* Time tooltip - shown while dragging */}
        {isDragging && currentTime && (
          <div className="absolute top-8 left-1/2 -translate-x-1/2 px-2 py-1 bg-bg-primary/95 border border-border-subtle rounded text-[10px] font-mono text-accent whitespace-nowrap shadow-lg">
            {formatPlayheadTime(currentTime)}
          </div>
        )}

        {/* Glow effect when dragging */}
        {isDragging && (
          <div className="absolute top-0 bottom-0 w-4 -left-2 bg-accent/10 pointer-events-none" />
        )}
      </div>

      {/* Click area for seeking (whole timeline area) */}
      <div
        className="absolute top-0 bottom-0 cursor-pointer"
        style={{
          left: trackLabelWidth,
          right: 0,
        }}
        onClick={(e) => {
          if (!onSeek || isDragging) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const width = rect.width;
          const newPosition = Math.max(0, Math.min(1, x / width));
          onSeek(newPosition);
        }}
      />
    </div>
  );
}
