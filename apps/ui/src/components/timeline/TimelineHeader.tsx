import { useMemo } from 'react';

interface TimelineHeaderProps {
  viewportStart: number;
  viewportEnd: number;
  trackLabelWidth: number;
  onRulerClick?: (timestamp: number) => void;
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const seconds = date.getSeconds().toString().padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
  return `${(ms / 3600000).toFixed(1)}h`;
}

export function TimelineHeader({
  viewportStart,
  viewportEnd,
  trackLabelWidth,
  onRulerClick,
}: TimelineHeaderProps) {
  const duration = viewportEnd - viewportStart;

  // Calculate tick marks based on duration
  const ticks = useMemo(() => {
    const tickCount = 10;
    const interval = duration / tickCount;
    const result: { position: number; label: string; major: boolean }[] = [];

    // Determine a nice interval
    let niceInterval: number;
    if (interval < 1000) {
      niceInterval = 500; // 500ms
    } else if (interval < 5000) {
      niceInterval = 1000; // 1s
    } else if (interval < 30000) {
      niceInterval = 5000; // 5s
    } else if (interval < 60000) {
      niceInterval = 10000; // 10s
    } else if (interval < 300000) {
      niceInterval = 60000; // 1m
    } else {
      niceInterval = 300000; // 5m
    }

    // Round start to nice interval
    const firstTick = Math.ceil(viewportStart / niceInterval) * niceInterval;

    for (let t = firstTick; t <= viewportEnd; t += niceInterval) {
      const position = (t - viewportStart) / duration;
      const isMajor = t % (niceInterval * 2) === 0;
      result.push({
        position,
        label: formatTime(t),
        major: isMajor,
      });
    }

    return result;
  }, [viewportStart, viewportEnd, duration]);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onRulerClick) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left - trackLabelWidth;
    const width = rect.width - trackLabelWidth;

    if (x < 0 || x > width) return;

    const position = x / width;
    const timestamp = viewportStart + position * duration;
    onRulerClick(timestamp);
  };

  return (
    <div
      className="h-6 border-b border-border-subtle flex items-end select-none cursor-pointer"
      onClick={handleClick}
    >
      {/* Track label spacer */}
      <div
        className="shrink-0 border-r border-border-subtle text-[10px] text-text-muted px-2 flex items-center justify-end"
        style={{ width: trackLabelWidth }}
      >
        {formatDuration(duration)}
      </div>

      {/* Ruler area */}
      <div className="flex-1 relative h-full">
        {/* Tick marks */}
        {ticks.map((tick, i) => (
          <div
            key={i}
            className="absolute bottom-0 flex flex-col items-center"
            style={{ left: `${tick.position * 100}%`, transform: 'translateX(-50%)' }}
          >
            <span
              className={`text-[9px] ${tick.major ? 'text-text-secondary' : 'text-text-muted'}`}
            >
              {tick.major && tick.label}
            </span>
            <div
              className={`w-px ${tick.major ? 'h-2 bg-border-default' : 'h-1 bg-border-subtle'}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
