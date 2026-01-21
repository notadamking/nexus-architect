import { Command } from 'commander';
import chalk from 'chalk';
import { agentCommand } from './ctl/agent.js';
import { taskCommand } from './ctl/task.js';
import { messageCommand } from './ctl/message.js';
import { timelineCommand } from './ctl/timeline.js';
import { historyCommand } from './ctl/history.js';
import { getApiClient } from '../lib/api-client.js';

export const ctlCommand = new Command('ctl')
  .description('Control commands for the Nexus Engine (for AI planners and CLI usage)');

// Add subcommands
ctlCommand.addCommand(agentCommand);
ctlCommand.addCommand(taskCommand);
ctlCommand.addCommand(messageCommand);
ctlCommand.addCommand(timelineCommand);
ctlCommand.addCommand(historyCommand);

// Status command at ctl level
ctlCommand
  .command('status')
  .description('Get system status')
  .option('--json', 'Output as JSON')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    const result = await client.getStatus();

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    if (options.json) {
      console.log(JSON.stringify(result.data, null, 2));
      return;
    }

    const status = result.data;
    if (!status) {
      console.error(chalk.red('No status data received'));
      process.exit(1);
    }

    console.log(chalk.bold('Nexus Engine Status'));
    console.log('');
    console.log(chalk.cyan('Engine:'));
    console.log(`  Status: ${status.engine.status === 'healthy' ? chalk.green('healthy') : chalk.red(status.engine.status)}`);
    console.log(`  Version: ${status.engine.version}`);
    console.log(`  Run ID: ${status.engine.runId || 'none'}`);
    console.log(`  Uptime: ${formatUptime(status.engine.uptime)}`);
    console.log(`  Clients: ${status.engine.connectedClients}`);
    console.log(`  Git Mode: ${status.engine.gitMode}`);
    console.log('');
    console.log(chalk.cyan('Agents:'));
    console.log(`  Total: ${status.agents.total}`);
    console.log(`  Running: ${chalk.green(status.agents.running.toString())}`);
    console.log('');
    console.log(chalk.cyan('Tasks:'));
    console.log(`  Total: ${status.tasks.total}`);
    for (const [taskStatus, count] of Object.entries(status.tasks.byStatus)) {
      console.log(`  ${taskStatus}: ${count}`);
    }
  });

// Planner commands at ctl level
ctlCommand
  .command('planner')
  .description('Manage the planner agent')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    // Default action: show planner status
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    const result = await client.getPlannerStatus();

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    const status = result.data;
    if (!status) {
      console.error(chalk.red('No status data received'));
      process.exit(1);
    }

    console.log(chalk.bold('Planner Status'));
    console.log(`  Running: ${status.running ? chalk.green('yes') : chalk.gray('no')}`);
    if (status.running) {
      console.log(`  ID: ${chalk.cyan(status.plannerId)}`);
      console.log(`  Type: ${status.plannerType}`);
      console.log(`  PID: ${status.pid}`);
      console.log(`  Started: ${status.startedAt}`);
    }
  });

// planner spawn subcommand
const plannerSpawn = new Command('planner:spawn')
  .description('Spawn the planner agent')
  .option('-t, --type <type>', 'Planner type (claude-code, codex, opencode)', 'claude-code')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    const result = await client.spawnPlanner(options.type);

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    console.log(chalk.green('Planner spawned successfully'));
    console.log(chalk.gray('Planner ID:'), result.data?.plannerId);
    console.log(chalk.gray('Type:'), result.data?.plannerType);
  });

ctlCommand.addCommand(plannerSpawn);

// planner terminate subcommand
const plannerTerminate = new Command('planner:terminate')
  .description('Terminate the planner agent')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    const result = await client.terminatePlanner();

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    console.log(chalk.green('Planner terminated'));
  });

ctlCommand.addCommand(plannerTerminate);

function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
}
