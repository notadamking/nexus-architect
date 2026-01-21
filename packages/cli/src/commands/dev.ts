import { Command } from 'commander';
import { spawn, type ChildProcess } from 'child_process';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import chalk from 'chalk';

const __dirname = dirname(fileURLToPath(import.meta.url));

export const devCommand = new Command('dev')
  .description('Start the Nexus Engine and Command Center UI for development')
  .option('-p, --port <port>', 'Engine port', '47800')
  .option('--ui-port <port>', 'UI dev server port', '5173')
  .option('--no-open', 'Do not open browser automatically')
  .action(async (options) => {
    // Use INIT_CWD (set by pnpm to original working directory) or fall back to cwd
    const cwd = process.env.INIT_CWD || process.cwd();
    const monorepoRoot = join(__dirname, '..', '..', '..', '..');

    console.log(chalk.bold.blue('🚀 Starting Nexus Architect Development Environment\n'));

    const processes: ChildProcess[] = [];
    let shuttingDown = false;

    const shutdown = () => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.log(chalk.yellow('\n\nShutting down...'));
      for (const proc of processes) {
        proc.kill('SIGTERM');
      }
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);

    try {
      // Start Engine
      console.log(chalk.cyan('Starting Engine on port ' + options.port + '...'));
      const engineProc = spawn(
        'pnpm',
        ['--filter', '@nexus/engine', 'dev'],
        {
          cwd: monorepoRoot,
          stdio: ['inherit', 'pipe', 'pipe'],
          env: {
            ...process.env,
            NEXUS_ENGINE_PORT: options.port,
            NEXUS_CWD: cwd,
            NODE_ENV: 'development',
          },
        }
      );
      processes.push(engineProc);

      engineProc.stdout?.on('data', (data) => {
        process.stdout.write(chalk.blue('[Engine] ') + data);
      });
      engineProc.stderr?.on('data', (data) => {
        process.stderr.write(chalk.red('[Engine] ') + data);
      });
      engineProc.on('error', (err) => {
        console.error(chalk.red('Engine failed to start:'), err.message);
      });
      engineProc.on('exit', (code) => {
        if (!shuttingDown) {
          console.log(chalk.yellow(`Engine exited with code ${code}`));
          shutdown();
        }
      });

      // Wait a moment for engine to start
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Start UI
      console.log(chalk.cyan('Starting UI on port ' + options.uiPort + '...'));
      const uiProc = spawn(
        'pnpm',
        ['--filter', '@nexus/ui', 'dev', '--port', options.uiPort],
        {
          cwd: monorepoRoot,
          stdio: ['inherit', 'pipe', 'pipe'],
          env: {
            ...process.env,
            VITE_ENGINE_URL: `ws://127.0.0.1:${options.port}/ws`,
          },
        }
      );
      processes.push(uiProc);

      uiProc.stdout?.on('data', (data) => {
        process.stdout.write(chalk.green('[UI] ') + data);
      });
      uiProc.stderr?.on('data', (data) => {
        process.stderr.write(chalk.red('[UI] ') + data);
      });
      uiProc.on('error', (err) => {
        console.error(chalk.red('UI failed to start:'), err.message);
      });
      uiProc.on('exit', (code) => {
        if (!shuttingDown) {
          console.log(chalk.yellow(`UI exited with code ${code}`));
          shutdown();
        }
      });

      console.log(chalk.bold.green('\n✓ Development environment starting'));
      console.log(chalk.dim('  Engine: ') + `http://127.0.0.1:${options.port}`);
      console.log(chalk.dim('  UI:     ') + `http://localhost:${options.uiPort}`);
      console.log(chalk.dim('\nPress Ctrl+C to stop\n'));

      // Open browser if requested
      if (options.open !== false) {
        const { default: open } = await import('open');
        setTimeout(() => {
          open(`http://localhost:${options.uiPort}`);
        }, 2000);
      }

      // Keep running until shutdown
      await new Promise(() => {});
    } catch (error) {
      console.error(chalk.red('Failed to start:'), error);
      shutdown();
      process.exit(1);
    }
  });
