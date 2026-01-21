import { test, expect } from '@playwright/test';

test.describe('Code Editor LSP Integration', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the app
    await page.goto('/');

    // Wait for the app to load - using data-testid
    await page.waitForSelector('[data-testid="app-shell"]', { timeout: 15000 });
  });

  /**
   * Helper to navigate to the agents folder in the file tree
   */
  async function navigateToAgentsFolder(page: import('@playwright/test').Page) {
    // Click on the Files tab in the left panel using data-testid
    const filesTab = page.getByTestId('left-panel-files-tab');
    await filesTab.click();

    // Wait for file tree to render using data-testid
    await page.waitForSelector('[data-testid="file-tree"]', { timeout: 5000 });

    // Navigate to apps/engine/src/agents folder
    const appsFolder = page.getByTestId('file-tree-node-apps');
    await appsFolder.click();
    await page.waitForTimeout(300);

    const engineFolder = page.getByTestId('file-tree-node-engine');
    await engineFolder.click();
    await page.waitForTimeout(300);

    const srcFolder = page.getByTestId('file-tree-node-src');
    await srcFolder.click();
    await page.waitForTimeout(300);

    // Expand agents folder
    const agentsFolder = page.getByTestId('file-tree-node-agents');
    await agentsFolder.click();
    await page.waitForTimeout(300);
  }

  /**
   * Helper to wait for Monaco editor to be ready
   */
  async function waitForMonacoEditor(page: import('@playwright/test').Page) {
    await page.waitForSelector('[data-testid="monaco-editor-wrapper"]', { timeout: 10000 });
    await page.waitForSelector('.monaco-editor', { timeout: 10000 });
    await page.waitForSelector('.monaco-editor .view-lines', { timeout: 10000 });
  }

  /**
   * Helper to count error decorations in Monaco
   */
  async function countErrorDecorations(page: import('@playwright/test').Page) {
    const squigglyErrors = await page.locator('.monaco-editor .squiggly-error').count();
    const cdrError = await page.locator('.monaco-editor .cdr.error').count();
    const wavyLine = await page.locator('.monaco-editor [class*="wavy-line"]').count();
    const squigglyUnnecessary = await page.locator('.monaco-editor .squiggly-unnecessary').count();
    const decorationError = await page.locator('.monaco-editor [class*="decoration"][class*="error"]').count();
    return squigglyErrors + cdrError + wavyLine + squigglyUnnecessary + decorationError;
  }

  /**
   * Helper to get marker details from Monaco
   */
  async function getMarkerDetails(page: import('@playwright/test').Page) {
    return page.evaluate(() => {
      const monaco = (window as unknown as { monaco?: { editor: { getModelMarkers: (opts: Record<string, unknown>) => Array<{ owner: string; message: string; severity: number }> } } }).monaco;
      if (!monaco) return { total: 0, byOwner: {} as Record<string, number>, messages: [] as string[] };

      const markers = monaco.editor.getModelMarkers({});
      const byOwner: Record<string, number> = {};
      const messages: string[] = [];

      markers.forEach((m) => {
        byOwner[m.owner] = (byOwner[m.owner] || 0) + 1;
        if (m.severity === 8) { // Error severity
          messages.push(`[${m.owner}] ${m.message}`);
        }
      });

      return { total: markers.length, byOwner, messages: messages.slice(0, 10) };
    });
  }

  test('should not show false module resolution errors when opening multiple TypeScript files', async ({ page }) => {
    // Capture console logs for debugging
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      const text = msg.text();
      if (text.includes('[LSP') || text.includes('Diagnostic')) {
        consoleLogs.push(text);
      }
    });

    await navigateToAgentsFolder(page);

    // STEP 1: Open the first TypeScript file (agent-manager.ts)
    // This triggers Monaco's TypeScript language activation
    console.log('Opening first file: agent-manager.ts');
    const agentManagerFile = page.getByTestId('file-tree-node-agent-manager.ts');
    await agentManagerFile.click();
    await waitForMonacoEditor(page);

    // Wait for Monaco TypeScript worker to process the file
    await page.waitForTimeout(2000);

    // STEP 2: Open a different TypeScript file (index.ts in agents folder)
    // Often errors appear after opening a second file
    console.log('Opening second file: index.ts');
    const indexFile = page.getByTestId('file-tree-node-index.ts');
    await indexFile.click();
    await waitForMonacoEditor(page);

    // Wait for Monaco to process
    await page.waitForTimeout(2000);

    // STEP 3: Go back to agent-manager.ts to trigger any lazy errors
    console.log('Re-opening first file: agent-manager.ts');
    await agentManagerFile.click();
    await waitForMonacoEditor(page);

    // STEP 4: Wait and check for errors multiple times
    // Monaco's TypeScript worker adds errors asynchronously
    let maxErrorCount = 0;
    let lastDecorationClasses: string[] = [];

    for (let i = 0; i < 15; i++) {
      await page.waitForTimeout(1000);

      const currentErrors = await countErrorDecorations(page);

      // Get all decoration classes for debugging
      const allDecorations = await page.locator('.monaco-editor .view-overlays > div').evaluateAll(
        (elements) => elements.map((el) => el.className).filter((c) => c.includes('cslr') || c.includes('squiggly'))
      );
      if (allDecorations.length > 0) {
        lastDecorationClasses = allDecorations;
      }

      if (currentErrors > maxErrorCount) {
        maxErrorCount = currentErrors;
        console.log(`Found ${currentErrors} errors at iteration ${i}`);
      }

      // If we found errors, get marker details and screenshot
      if (maxErrorCount > 0) {
        const markerDetails = await getMarkerDetails(page);
        console.log('Marker details:', JSON.stringify(markerDetails, null, 2));
        await page.screenshot({ path: 'test-results/lsp-error-decorations.png' });
        console.log('Found decoration classes:', lastDecorationClasses);
        break;
      }
    }

    // Log decoration classes for debugging
    if (lastDecorationClasses.length > 0) {
      console.log('Decoration classes found:', lastDecorationClasses);
    }

    // Log all captured console messages
    if (consoleLogs.length > 0) {
      console.log('\n=== Browser Console Logs ===');
      consoleLogs.forEach(log => console.log(log));
      console.log('=== End Console Logs ===\n');
    }

    // There should be no error decorations for valid imports
    expect(maxErrorCount).toBe(0);
  });

  test('should have no TypeScript markers in Monaco after opening multiple files', async ({ page }) => {
    await navigateToAgentsFolder(page);

    // STEP 1: Open the first TypeScript file
    console.log('Opening first file: agent-manager.ts');
    const agentManagerFile = page.getByTestId('file-tree-node-agent-manager.ts');
    await agentManagerFile.click();
    await waitForMonacoEditor(page);
    await page.waitForTimeout(2000);

    // STEP 2: Open a second TypeScript file
    console.log('Opening second file: index.ts');
    const indexFile = page.getByTestId('file-tree-node-index.ts');
    await indexFile.click();
    await waitForMonacoEditor(page);
    await page.waitForTimeout(2000);

    // STEP 3: Go back to first file
    console.log('Re-opening first file: agent-manager.ts');
    await agentManagerFile.click();
    await waitForMonacoEditor(page);

    // STEP 4: Wait longer and check for TypeScript markers
    await page.waitForTimeout(5000);

    // Check for TypeScript markers multiple times
    let hasTypescriptMarkers = false;
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(500);

      hasTypescriptMarkers = await page.evaluate(() => {
        // Access Monaco's global registry
        const monaco = (window as unknown as { monaco?: { editor: { getModelMarkers: (opts: Record<string, unknown>) => Array<{ owner: string; message: string }> } } }).monaco;
        if (!monaco) return false;

        // Get all markers
        const markers = monaco.editor.getModelMarkers({});

        // Check for markers with owner 'typescript'
        const tsMarkers = markers.filter((m) => m.owner === 'typescript');
        if (tsMarkers.length > 0) {
          console.log('TypeScript markers found:', tsMarkers.map(m => m.message));
        }
        return tsMarkers.length > 0;
      });

      if (hasTypescriptMarkers) {
        console.log(`TypeScript markers found at iteration ${i}`);
        await page.screenshot({ path: 'test-results/typescript-markers.png' });
        break;
      }
    }

    expect(hasTypescriptMarkers).toBe(false);
  });

  test('should not show errors when rapidly switching between TypeScript files', async ({ page }) => {
    await navigateToAgentsFolder(page);

    const agentManagerFile = page.getByTestId('file-tree-node-agent-manager.ts');
    const indexFile = page.getByTestId('file-tree-node-index.ts');

    // Rapidly switch between files multiple times
    for (let i = 0; i < 5; i++) {
      console.log(`Switch iteration ${i + 1}: Opening agent-manager.ts`);
      await agentManagerFile.click();
      await waitForMonacoEditor(page);
      await page.waitForTimeout(500);

      console.log(`Switch iteration ${i + 1}: Opening index.ts`);
      await indexFile.click();
      await waitForMonacoEditor(page);
      await page.waitForTimeout(500);
    }

    // End on agent-manager.ts and wait for any deferred errors
    await agentManagerFile.click();
    await waitForMonacoEditor(page);

    // Wait for any async errors to appear
    let maxErrorCount = 0;
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(1000);
      const currentErrors = await countErrorDecorations(page);
      if (currentErrors > maxErrorCount) {
        maxErrorCount = currentErrors;
        console.log(`Found ${currentErrors} errors at iteration ${i}`);
        await page.screenshot({ path: 'test-results/rapid-switch-errors.png' });
      }
    }

    expect(maxErrorCount).toBe(0);
  });
});
