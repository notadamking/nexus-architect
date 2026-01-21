import { useCallback, useRef, useState } from 'react';

interface PlayheadProps {
  position: number; // 0-1 percentage position
  isLive: boolean;
  trackLabelWidth: number;
  onSeek?: (position: number) => void;
}

export function Playhead({ position, isLive, trackLabelWidth, onSeek }: PlayheadProps) {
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

  return (
    <div ref={containerRef} className="absolute inset-0 pointer-events-none z-20">
      <div
        className={`absolute top-0 bottom-0 w-0.5 pointer-events-auto cursor-ew-resize transition-colors ${
          isDragging ? 'bg-accent' : 'bg-accent/80 hover:bg-accent'
        }`}
        style={{ left: `calc(${trackLabelWidth}px + ${position * 100}% * (100% - ${trackLabelWidth}px) / 100%)` }}
        onMouseDown={handleMouseDown}
      >
        {/* Playhead handle */}
        <div
          className={`absolute -top-0 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full border-2 ${
            isLive
              ? 'bg-accent border-accent animate-pulse'
              : 'bg-accent-dark border-accent'
          }`}
        />

        {/* Playhead line shadow for visibility */}
        <div className="absolute inset-0 w-0.5 bg-black/20 translate-x-px" />

        {/* Live indicator */}
        {isLive && (
          <div className="absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded text-[9px] font-medium bg-accent text-bg-primary">
            LIVE
          </div>
        )}
      </div>
    </div>
  );
}
