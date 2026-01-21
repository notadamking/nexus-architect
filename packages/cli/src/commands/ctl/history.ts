import { Command } from 'commander';
import chalk from 'chalk';
import { getApiClient } from '../../lib/api-client.js';

export const historyCommand = new Command('history')
  .description('History and time travel commands');

// List checkpoints
historyCommand
  .command('checkpoints')
  .description('List checkpoints')
  .option('--limit <n>', 'Maximum number of checkpoints to show', '20')
  .option('--reason <reason>', 'Filter by reason: manual, task_complete, green, time_based')
  .option('--json', 'Output as JSON')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({
      host: options.host,
      port: options.port ? parseInt(options.port) : undefined,
    });

    const result = await client.getCheckpoints({
      limit: options.limit ? parseInt(options.limit) : undefined,
      reason: options.reason,
    });

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    const data = result.data!;

    if (options.json) {
      console.log(JSON.stringify(data, null, 2));
      return;
    }

    console.log(chalk.bold(`Checkpoints (${data.checkpoints.length})`));
    console.log('');

    for (const cp of data.checkpoints) {
      const time = new Date(cp.timestamp).toLocaleString();
      const reasonColor =
        cp.reason === 'green'
          ? chalk.green
          : cp.reason === 'task_complete'
            ? chalk.cyan
            : cp.reason === 'manual'
              ? chalk.yellow
              : chalk.gray;

      console.log(chalk.bold(cp.checkpointId));
      console.log(`  ${chalk.gray('Commit:')} ${chalk.cyan(cp.commitHash.substring(0, 8))}`);
      console.log(`  ${chalk.gray('Time:')} ${time}`);
      console.log(`  ${chalk.gray('Reason:')} ${reasonColor(cp.reason)}`);
      if (cp.taskId) {
        console.log(`  ${chalk.gray('Task:')} ${cp.taskId}`);
      }
      if (cp.message) {
        console.log(`  ${chalk.gray('Message:')} ${cp.message}`);
      }
      console.log('');
    }
  });

// Get state at a specific sequence
historyCommand
  .command('state')
  .description('Get system state at a specific event sequence')
  .option('--at-seq <seq>', 'Event sequence number to reconstruct state at')
  .option('--include <views>', 'Comma-separated views to include: tasks,agents,chat,locks')
  .option('--json', 'Output as JSON')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({
      host: options.host,
      port: options.port ? parseInt(options.port) : undefined,
    });

    if (!options.atSeq) {
      console.error(chalk.red('Error:'), '--at-seq is required');
      process.exit(1);
    }

    const result = await client.seekToSeq(parseInt(options.atSeq));

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    const data = result.data!;

    if (options.json) {
      console.log(JSON.stringify(data, null, 2));
      return;
    }

    console.log(chalk.bold('State Reconstruction'));
    console.log('');
    console.log(chalk.cyan('Target Seq:'), data.targetSeq);
    console.log(chalk.cyan('Actual Seq:'), data.actualSeq);
    console.log(chalk.cyan('Events Replayed:'), data.eventsReplayed);
    if (data.fromSnapshot) {
      console.log(chalk.cyan('From Snapshot:'), `${data.fromSnapshot.id} (seq: ${data.fromSnapshot.eventSeq})`);
    }
    console.log('');

    const include = options.include ? options.include.split(',') : ['tasks', 'agents'];
    const views = data.views as { tasks: unknown[]; agents: unknown[]; chat: unknown[]; locks: unknown[] };

    if (include.includes('tasks')) {
      console.log(chalk.bold('Tasks:'), views.tasks.length);
      for (const task of views.tasks.slice(0, 5) as Array<{ taskId: string; title: string; status: string }>) {
        console.log(`  ${task.taskId}: ${task.title} [${task.status}]`);
      }
      if (views.tasks.length > 5) {
        console.log(chalk.gray(`  ... and ${views.tasks.length - 5} more`));
      }
      console.log('');
    }

    if (include.includes('agents')) {
      console.log(chalk.bold('Agents:'), views.agents.length);
      for (const agent of views.agents as Array<{ agentId: string; name: string; status: string }>) {
        const statusColor = agent.status === 'running' ? chalk.green : chalk.gray;
        console.log(`  ${agent.agentId}: ${agent.name} [${statusColor(agent.status)}]`);
      }
      console.log('');
    }

    if (include.includes('chat')) {
      console.log(chalk.bold('Chat Messages:'), views.chat.length);
      console.log('');
    }

    if (include.includes('locks')) {
      console.log(chalk.bold('Active Locks:'), views.locks.length);
      console.log('');
    }
  });

// Get file at a specific sequence
historyCommand
  .command('file <path>')
  .description('Get file content at a specific event sequence')
  .option('--at-seq <seq>', 'Event sequence number')
  .option('--diff', 'Show diff from current version')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (path, options) => {
    const client = getApiClient({
      host: options.host,
      port: options.port ? parseInt(options.port) : undefined,
    });

    const result = await client.getFileAtSeq(path, options.atSeq ? parseInt(options.atSeq) : undefined);

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    console.log(JSON.stringify(result.data, null, 2));
  });

// Diff between two sequences
historyCommand
  .command('diff')
  .description('Show differences between two event sequences')
  .requiredOption('--from <seq>', 'Starting event sequence')
  .requiredOption('--to <seq>', 'Ending event sequence')
  .option('--json', 'Output as JSON')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({
      host: options.host,
      port: options.port ? parseInt(options.port) : undefined,
    });

    const result = await client.getDiff(parseInt(options.from), parseInt(options.to));

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    if (options.json) {
      console.log(JSON.stringify(result.data, null, 2));
      return;
    }

    console.log(chalk.bold(`Diff: seq ${options.from} -> ${options.to}`));
    console.log(JSON.stringify(result.data, null, 2));
  });

// List snapshots
historyCommand
  .command('snapshots')
  .description('List available state snapshots')
  .option('--json', 'Output as JSON')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({
      host: options.host,
      port: options.port ? parseInt(options.port) : undefined,
    });

    const result = await client.getSnapshots();

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    const data = result.data!;

    if (options.json) {
      console.log(JSON.stringify(data, null, 2));
      return;
    }

    console.log(chalk.bold(`Snapshots (${data.snapshots.length})`));
    console.log('');

    for (const snap of data.snapshots) {
      const time = new Date(snap.timestamp).toLocaleString();
      const size = formatBytes(snap.sizeBytes);
      console.log(`${chalk.cyan(snap.id)} @ seq ${snap.eventSeq}`);
      console.log(`  ${chalk.gray('Time:')} ${time}`);
      console.log(`  ${chalk.gray('Reason:')} ${snap.reason}`);
      console.log(`  ${chalk.gray('Size:')} ${size}`);
      console.log('');
    }
  });

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
