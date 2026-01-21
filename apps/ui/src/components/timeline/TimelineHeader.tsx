import { useMemo, useState, useCallback } from 'react';

interface TimelineHeaderProps {
  viewportStart: number;
  viewportEnd: number;
  trackLabelWidth: number;
  onRulerClick?: (timestamp: number) => void;
}

function formatTime(timestamp: number, showMs = false): string {
  const date = new Date(timestamp);
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const seconds = date.getSeconds().toString().padStart(2, '0');
  if (showMs) {
    const ms = date.getMilliseconds().toString().padStart(3, '0');
    return `${hours}:${minutes}:${seconds}.${ms}`;
  }
  return `${hours}:${minutes}:${seconds}`;
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
  return `${(ms / 3600000).toFixed(1)}h`;
}

// Tick mark types for professional ruler
type TickType = 'major' | 'minor' | 'sub';

interface Tick {
  position: number;
  label: string;
  type: TickType;
  timestamp: number;
}

const RULER_HEIGHT = 28;

export function TimelineHeader({
  viewportStart,
  viewportEnd,
  trackLabelWidth,
  onRulerClick,
}: TimelineHeaderProps) {
  const duration = viewportEnd - viewportStart;
  const [hoverPosition, setHoverPosition] = useState<number | null>(null);
  const [hoverTimestamp, setHoverTimestamp] = useState<number | null>(null);

  // Calculate tick marks with major/minor/sub divisions
  const ticks = useMemo(() => {
    const result: Tick[] = [];

    // Determine nice intervals based on duration
    let majorInterval: number;
    let minorInterval: number;
    let subInterval: number | null = null;

    if (duration < 5000) {
      // Less than 5s: 1s major, 250ms minor, 100ms sub
      majorInterval = 1000;
      minorInterval = 250;
      subInterval = 100;
    } else if (duration < 30000) {
      // Less than 30s: 5s major, 1s minor
      majorInterval = 5000;
      minorInterval = 1000;
    } else if (duration < 120000) {
      // Less than 2m: 15s major, 5s minor
      majorInterval = 15000;
      minorInterval = 5000;
    } else if (duration < 600000) {
      // Less than 10m: 1m major, 15s minor
      majorInterval = 60000;
      minorInterval = 15000;
    } else if (duration < 3600000) {
      // Less than 1h: 5m major, 1m minor
      majorInterval = 300000;
      minorInterval = 60000;
    } else {
      // More than 1h: 15m major, 5m minor
      majorInterval = 900000;
      minorInterval = 300000;
    }

    // Generate sub ticks first (only at high zoom)
    if (subInterval) {
      const firstSub = Math.ceil(viewportStart / subInterval) * subInterval;
      for (let t = firstSub; t <= viewportEnd; t += subInterval) {
        if (t % minorInterval !== 0) {
          const position = (t - viewportStart) / duration;
          result.push({ position, label: '', type: 'sub', timestamp: t });
        }
      }
    }

    // Generate minor ticks
    const firstMinor = Math.ceil(viewportStart / minorInterval) * minorInterval;
    for (let t = firstMinor; t <= viewportEnd; t += minorInterval) {
      if (t % majorInterval !== 0) {
        const position = (t - viewportStart) / duration;
        result.push({ position, label: '', type: 'minor', timestamp: t });
      }
    }

    // Generate major ticks with labels
    const firstMajor = Math.ceil(viewportStart / majorInterval) * majorInterval;
    for (let t = firstMajor; t <= viewportEnd; t += majorInterval) {
      const position = (t - viewportStart) / duration;
      result.push({
        position,
        label: formatTime(t),
        type: 'major',
        timestamp: t,
      });
    }

    return result;
  }, [viewportStart, viewportEnd, duration]);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!onRulerClick) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left - trackLabelWidth;
      const width = rect.width - trackLabelWidth;

      if (x < 0 || x > width) return;

      const position = x / width;
      const timestamp = viewportStart + position * duration;
      onRulerClick(timestamp);
    },
    [onRulerClick, trackLabelWidth, viewportStart, duration]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left - trackLabelWidth;
      const width = rect.width - trackLabelWidth;

      if (x < 0 || x > width) {
        setHoverPosition(null);
        setHoverTimestamp(null);
        return;
      }

      const position = x / width;
      const timestamp = viewportStart + position * duration;
      setHoverPosition(position);
      setHoverTimestamp(timestamp);
    },
    [trackLabelWidth, viewportStart, duration]
  );

  const handleMouseLeave = useCallback(() => {
    setHoverPosition(null);
    setHoverTimestamp(null);
  }, []);

  return (
    <div
      className="border-b border-border-subtle flex select-none cursor-pointer bg-bg-secondary/60"
      style={{ height: RULER_HEIGHT }}
      onClick={handleClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {/* Track label spacer - shows viewport duration */}
      <div
        className="shrink-0 border-r border-border-subtle/60 text-[10px] text-text-muted px-2 flex items-center justify-end font-mono tabular-nums bg-bg-tertiary/40"
        style={{ width: trackLabelWidth }}
      >
        <span className="text-text-secondary">{formatDuration(duration)}</span>
      </div>

      {/* Ruler area */}
      <div className="flex-1 relative h-full overflow-hidden">
        {/* Background gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-bg-tertiary/20 to-transparent" />

        {/* Tick marks */}
        {ticks.map((tick, i) => (
          <div
            key={`${tick.type}-${i}`}
            className="absolute bottom-0 flex flex-col items-center"
            style={{ left: `${tick.position * 100}%`, transform: 'translateX(-50%)' }}
          >
            {/* Label for major ticks */}
            {tick.type === 'major' && (
              <span className="text-[10px] font-mono text-text-secondary mb-0.5 tabular-nums">
                {tick.label}
              </span>
            )}
            {/* Tick line */}
            <div
              className={`w-px ${
                tick.type === 'major'
                  ? 'h-3 bg-border-default'
                  : tick.type === 'minor'
                    ? 'h-2 bg-border-subtle/80'
                    : 'h-1 bg-border-subtle/50'
              }`}
            />
          </div>
        ))}

        {/* Hover indicator with timestamp */}
        {hoverPosition !== null && hoverTimestamp !== null && (
          <>
            {/* Hover line */}
            <div
              className="absolute top-0 bottom-0 w-px bg-accent/60 pointer-events-none"
              style={{ left: `${hoverPosition * 100}%` }}
            />
            {/* Hover timestamp tooltip */}
            <div
              className="absolute top-0 px-1.5 py-0.5 bg-bg-primary/90 border border-border-subtle rounded text-[9px] font-mono text-accent pointer-events-none whitespace-nowrap transform -translate-x-1/2"
              style={{ left: `${hoverPosition * 100}%` }}
            >
              {formatTime(hoverTimestamp, duration < 10000)}
            </div>
          </>
        )}

        {/* Bottom ruler line */}
        <div className="absolute bottom-0 left-0 right-0 h-px bg-border-subtle" />
      </div>
    </div>
  );
}
