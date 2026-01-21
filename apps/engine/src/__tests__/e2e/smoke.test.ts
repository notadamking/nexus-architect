import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawn, type ChildProcess } from 'child_process';
import { WebSocket } from 'ws';
import { mkdir, rm, writeFile } from 'fs/promises';
import { join } from 'path';
import { simpleGit } from 'simple-git';

const TEST_DIR = join(process.cwd(), '.test-temp');
const NEXUS_DIR = join(TEST_DIR, '.nexus');
const ENGINE_PORT = 47899;

describe('E2E Smoke Test', () => {
  let engineProcess: ChildProcess | null = null;

  beforeAll(async () => {
    // Clean up any previous test directory
    try {
      await rm(TEST_DIR, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }

    // Create test directory structure
    await mkdir(NEXUS_DIR, { recursive: true });
    await mkdir(join(NEXUS_DIR, 'config'), { recursive: true });
    await mkdir(join(NEXUS_DIR, 'views'), { recursive: true });
    await mkdir(join(NEXUS_DIR, 'git'), { recursive: true });

    // Initialize shadow git for the test directory
    const git = simpleGit(TEST_DIR);
    await git.init({ '--separate-git-dir': join(NEXUS_DIR, 'git') });
    await git.addConfig('user.email', 'test@example.com');
    await git.addConfig('user.name', 'Test User');

    // Create a dummy file to commit
    await writeFile(join(TEST_DIR, '.gitkeep'), '');
    await git.add('.');
    await git.commit('[nexus] Initial test commit', { '--allow-empty': null });

    // Create minimal config with shadow git mode
    await writeFile(
      join(NEXUS_DIR, 'config', 'nexus.json'),
      JSON.stringify({
        version: '1.0.0',
        gitMode: 'shadow',
        checkpointCadence: 'manual',
      })
    );

    await writeFile(
      join(NEXUS_DIR, 'config', 'fleet.json'),
      JSON.stringify({ agents: [] })
    );

    await writeFile(
      join(NEXUS_DIR, 'config', 'ui.json'),
      JSON.stringify({ defaultFocusMode: 'plan' })
    );

    await writeFile(
      join(NEXUS_DIR, 'config', 'policy.json'),
      JSON.stringify({ secretPatterns: [], global: { denyPaths: [] } })
    );

    await writeFile(join(NEXUS_DIR, 'VERSION'), '1.0.0');
  }, 30000);

  afterAll(async () => {
    // Stop engine
    if (engineProcess) {
      engineProcess.kill('SIGTERM');
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    // Clean up test directory
    try {
      await rm(TEST_DIR, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  });

  it('should start engine and accept WebSocket connection', async () => {
    // This test is designed to be run manually or in CI
    // Get engine path relative to this test file
    const testDir = new URL('.', import.meta.url).pathname;
    const enginePath = join(testDir, '..', '..', 'index.ts');

    // Start engine
    engineProcess = spawn('npx', ['tsx', enginePath, '--port', String(ENGINE_PORT)], {
      cwd: TEST_DIR,
      stdio: 'pipe',
      env: { ...process.env, NODE_ENV: 'test' },
    });

    // Capture stderr for debugging
    let stderrOutput = '';
    engineProcess.stderr?.on('data', (data: Buffer) => {
      stderrOutput += data.toString();
    });

    // Wait for engine to start
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        const errMsg = stderrOutput ? `Engine start timeout. Stderr: ${stderrOutput}` : 'Engine start timeout';
        reject(new Error(errMsg));
      }, 10000);

      engineProcess!.stdout?.on('data', (data: Buffer) => {
        const output = data.toString();
        if (output.includes('ready') || output.includes('listening')) {
          clearTimeout(timeout);
          resolve();
        }
      });

      engineProcess!.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });

    // Try to connect via WebSocket (endpoint is /ws)
    const ws = new WebSocket(`ws://localhost:${ENGINE_PORT}/ws`);

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('WebSocket connection timeout')), 5000);

      ws.on('open', () => {
        clearTimeout(timeout);
        resolve();
      });

      ws.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });

    expect(ws.readyState).toBe(WebSocket.OPEN);

    // Wait for connection:ack first
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Connection ack timeout')), 5000);

      ws.once('message', (data: Buffer) => {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'connection:ack') {
          clearTimeout(timeout);
          resolve();
        } else {
          clearTimeout(timeout);
          reject(new Error(`Expected connection:ack, got ${msg.type}`));
        }
      });
    });

    // Request hydration
    ws.send(JSON.stringify({ type: 'hydrate:request', requestId: 'test-hydrate-1' }));

    // Wait for hydration response (ignoring event broadcasts)
    const response = await new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Hydration timeout')), 5000);

      const messageHandler = (data: Buffer) => {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'hydrate:response') {
          clearTimeout(timeout);
          ws.off('message', messageHandler);
          resolve(data.toString());
        }
        // Ignore event:broadcast and other messages while waiting
      };
      ws.on('message', messageHandler);
    });

    const parsed = JSON.parse(response);
    expect(parsed.type).toBe('hydrate:response');
    expect(parsed.views).toBeDefined();

    // Clean up
    ws.close();
  }, 30000);

  it('should handle chat message via WebSocket', async () => {
    // Skip if no engine process
    if (!engineProcess) {
      console.log('Skipping: engine not running');
      return;
    }

    const ws = new WebSocket(`ws://localhost:${ENGINE_PORT}/ws`);

    await new Promise<void>((resolve, reject) => {
      ws.on('open', resolve);
      ws.on('error', reject);
      setTimeout(() => reject(new Error('Timeout')), 5000);
    });

    // Wait for connection:ack first
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Connection ack timeout')), 5000);

      ws.once('message', (data: Buffer) => {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'connection:ack') {
          clearTimeout(timeout);
          resolve();
        } else {
          clearTimeout(timeout);
          reject(new Error(`Expected connection:ack, got ${msg.type}`));
        }
      });
    });

    // Send chat message
    ws.send(JSON.stringify({
      type: 'command:request',
      requestId: 'test-chat-1',
      command: 'chat:post',
      payload: {
        content: 'Hello from E2E test',
      },
    }));

    // Wait for event broadcast (skip command:response and other messages)
    const response = await new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timeout waiting for MessagePosted event')), 5000);

      const messageHandler = (data: Buffer) => {
        const msg = JSON.parse(data.toString());
        // Look for either HumanMessagePosted or MessagePosted
        if (msg.type === 'event:broadcast' &&
            (msg.event?.type === 'MessagePosted' || msg.event?.type === 'HumanMessagePosted')) {
          clearTimeout(timeout);
          ws.off('message', messageHandler);
          resolve(data.toString());
        }
        // Ignore command:response and other messages while waiting
      };
      ws.on('message', messageHandler);
    });

    const parsed = JSON.parse(response);
    expect(parsed.event.data.content).toBe('Hello from E2E test');

    ws.close();
  }, 15000);

  it('should respond to health check', async () => {
    // Skip if no engine process
    if (!engineProcess) {
      console.log('Skipping: engine not running');
      return;
    }

    const response = await fetch(`http://localhost:${ENGINE_PORT}/health`);
    expect(response.ok).toBe(true);

    const health = await response.json();
    expect(health.status).toBe('healthy');
    expect(health.version).toBeDefined();
    expect(health.runId).toBeDefined();
  }, 5000);
});
