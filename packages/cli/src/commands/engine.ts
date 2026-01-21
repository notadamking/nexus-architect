import { Command } from 'commander';
import { spawn } from 'child_process';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import chalk from 'chalk';

const __dirname = dirname(fileURLToPath(import.meta.url));

export const engineCommand = new Command('engine')
  .description('Start the Nexus Engine as a standalone process')
  .option('-p, --port <port>', 'Port to bind (0 for auto-assign)', '47800')
  .option('-h, --host <host>', 'Host to bind', '127.0.0.1')
  .option('--simulate', 'Run in simulation mode with fake agents')
  .action(async (options) => {
    // Use INIT_CWD (set by pnpm to original working directory) or fall back to cwd
    const cwd = process.env.INIT_CWD || process.cwd();
    const monorepoRoot = join(__dirname, '..', '..', '..', '..');

    console.log(chalk.bold.blue('🔧 Starting Nexus Engine\n'));

    try {
      const engineProc = spawn(
        'pnpm',
        ['--filter', '@nexus/engine', 'dev'],
        {
          cwd: monorepoRoot,
          stdio: 'inherit',
          env: {
            ...process.env,
            NEXUS_CWD: cwd,
            NEXUS_ENGINE_PORT: options.port,
            NEXUS_ENGINE_HOST: options.host,
            NEXUS_SIMULATE: options.simulate ? '1' : '',
            NODE_ENV: process.env.NODE_ENV || 'development',
          },
        }
      );

      engineProc.on('error', (err) => {
        console.error(chalk.red('Failed to start engine:'), err.message);
        process.exit(1);
      });

      engineProc.on('exit', (code) => {
        process.exit(code || 0);
      });

      // Handle shutdown
      const shutdown = () => {
        console.log(chalk.yellow('\nShutting down engine...'));
        engineProc.kill('SIGTERM');
      };

      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    } catch (error) {
      console.error(chalk.red('Failed to start engine:'), error);
      process.exit(1);
    }
  });
