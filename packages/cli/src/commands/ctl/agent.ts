import { Command } from 'commander';
import chalk from 'chalk';
import { getApiClient } from '../../lib/api-client.js';

export const agentCommand = new Command('agent')
  .description('Manage agents');

agentCommand
  .command('spawn')
  .description('Spawn a new agent')
  .requiredOption('-t, --type <type>', 'Agent type (claude-code, codex, opencode)')
  .option('--task <taskId>', 'Assign to task on spawn')
  .option('--id <agentId>', 'Custom agent ID')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    const result = await client.spawnAgent(options.type, options.task, options.id);

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    console.log(chalk.green('Agent spawned successfully'));
    console.log(chalk.gray('Agent ID:'), result.data?.agentId);
    console.log(chalk.gray('Type:'), result.data?.agentType);
    if (options.task) {
      console.log(chalk.gray('Task:'), options.task, chalk.green('(assigned)'));
    }
  });

agentCommand
  .command('terminate <agentId>')
  .description('Terminate a running agent')
  .option('--reason <reason>', 'Termination reason', 'manual')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (agentId, options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    const result = await client.terminateAgent(agentId, options.reason);

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    console.log(chalk.green('Agent terminated:'), agentId);
  });

agentCommand
  .command('list')
  .description('List all agents')
  .option('--json', 'Output as JSON')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    const result = await client.listAgents();

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    const agents = result.data?.agents || [];

    if (options.json) {
      console.log(JSON.stringify(agents, null, 2));
      return;
    }

    if (agents.length === 0) {
      console.log(chalk.yellow('No agents found'));
      return;
    }

    console.log(chalk.bold('Agents:'));
    for (const agent of agents) {
      const statusColor = agent.status === 'running' ? chalk.green : agent.status === 'error' ? chalk.red : chalk.gray;
      console.log(`  ${chalk.cyan(agent.agentId)} (${agent.type})`);
      console.log(`    Status: ${statusColor(agent.status)}`);
      if (agent.currentTask) {
        console.log(`    Task: ${agent.currentTask}`);
      }
      if (agent.workspacePath) {
        console.log(`    Workspace: ${agent.workspacePath}`);
      }
    }
  });

agentCommand
  .command('status <agentId>')
  .description('Get agent status')
  .option('--json', 'Output as JSON')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (agentId, options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    const result = await client.getAgent(agentId);

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    const agent = result.data?.agent;

    if (options.json) {
      console.log(JSON.stringify(agent, null, 2));
      return;
    }

    if (!agent) {
      console.error(chalk.red('Agent not found'));
      process.exit(1);
    }

    const statusColor = agent.status === 'running' ? chalk.green : agent.status === 'error' ? chalk.red : chalk.gray;
    console.log(chalk.bold('Agent:'), chalk.cyan(agent.agentId));
    console.log(`  Type: ${agent.type}`);
    console.log(`  Status: ${statusColor(agent.status)}`);
    if (agent.currentTask) {
      console.log(`  Task: ${agent.currentTask}`);
    }
    if (agent.workspacePath) {
      console.log(`  Workspace: ${agent.workspacePath}`);
    }
    if (agent.lastHeartbeat) {
      console.log(`  Last Heartbeat: ${agent.lastHeartbeat}`);
    }
    if (agent.error) {
      console.log(`  Error: ${chalk.red(agent.error)}`);
    }
  });

agentCommand
  .command('input <agentId>')
  .description('Send input to an agent terminal')
  .requiredOption('-m, --message <message>', 'Message/command to send')
  .option('--no-submit', 'Send text only without pressing Enter')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (agentId, options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    // Two-step submission strategy (matches frontend RightSidebar.tsx approach)
    // Step 1: Send the message text (without Enter)
    const textResult = await client.sendTerminalInput(agentId, options.message);
    if (!textResult.success) {
      console.error(chalk.red('Error:'), textResult.error);
      process.exit(1);
    }

    // Step 2: If submit is enabled, send Enter after 50ms delay
    if (options.submit !== false) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      const enterResult = await client.sendTerminalInput(agentId, '\r');
      if (!enterResult.success) {
        console.error(chalk.red('Error sending Enter:'), enterResult.error);
        process.exit(1);
      }
    }

    console.log(chalk.green('Input sent to agent:'), agentId);
  });
