import { useEffect, useRef } from 'react';
import { useStore, OpenFile } from '../store';

// Simple basename implementation for browser
function basename(path: string): string {
  return path.split('/').pop() || path;
}

/**
 * Hook that restores previously open files from persisted config after hydration.
 * Loads file contents via commands and re-opens them in the editor.
 */
export function useFileRestoration() {
  const sendCommand = useStore((s) => s.sendCommand);
  const isHydrated = useStore((s) => s.views.isHydrated);
  const config = useStore((s) => s.config);
  const openFileInTab = useStore((s) => s.openFileInTab);
  const setActiveFile = useStore((s) => s.setActiveFile);
  const setCenterView = useStore((s) => s.setCenterView);

  const restoredRef = useRef(false);

  useEffect(() => {
    // Only run once after hydration when we have config
    if (!isHydrated || restoredRef.current || !config?.ui) return;

    const openFilePaths = config.ui.openFilePaths;
    const activeFilePath = config.ui.activeFilePath;

    // No files to restore
    if (!openFilePaths || openFilePaths.length === 0) {
      restoredRef.current = true;
      return;
    }

    restoredRef.current = true;

    // Restore each file
    const restoreFiles = async () => {
      for (const filePath of openFilePaths) {
        try {
          const result = await sendCommand({
            type: 'files:read',
            path: filePath,
          }) as { content: string; size: number };

          if (result?.content !== undefined) {
            const file: OpenFile = {
              path: filePath,
              name: basename(filePath),
              content: result.content,
              originalContent: result.content,
              size: result.size || result.content.length,
              loading: false,
              isDirty: false,
              isPinned: true, // Restored files are pinned
            };

            openFileInTab(file);
          }
        } catch (error) {
          console.warn(`Failed to restore file ${filePath}:`, error);
        }
      }

      // Set the active file if it was persisted and successfully loaded
      if (activeFilePath && openFilePaths.includes(activeFilePath)) {
        setActiveFile(activeFilePath);
        setCenterView('file');
      }
    };

    restoreFiles();
  }, [isHydrated, config, sendCommand, openFileInTab, setActiveFile, setCenterView]);
}
