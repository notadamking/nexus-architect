import React from 'react';
import { useStore } from '../../store';

export function SchemaVersionWarning() {
  const schemaVersion = useStore((s) => s.schemaVersion);

  // Don't show anything if no version info or if compatible with same version
  if (!schemaVersion) {
    return null;
  }

  // Only show warning if there's an actual message to display
  // (i.e., not just "Schema version is compatible.")
  if (schemaVersion.message === 'Schema version is compatible.') {
    return null;
  }

  const isError = !schemaVersion.compatible;

  return (
    <div
      className={`flex items-center gap-2 py-2 px-4 text-[13px] border-b ${
        isError
          ? 'bg-[#4a1515] border-[#6b1f1f] text-[#ff6b6b]'
          : 'bg-[#433500] border-[#665200] text-[#ffd700]'
      }`}
    >
      <span className="text-[16px]">{isError ? '⛔' : '⚠️'}</span>
      <span className="flex-1">
        {schemaVersion.message}
        {isError && (
          <span className="font-bold">
            {' '}UI is in read-only mode.
          </span>
        )}
      </span>
      <span className="text-[11px] opacity-80 font-mono">
        (stored: {schemaVersion.currentVersion}, expected: {schemaVersion.expectedVersion})
      </span>
    </div>
  );
}
