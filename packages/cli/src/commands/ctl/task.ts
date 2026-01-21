import { Command } from 'commander';
import chalk from 'chalk';
import { getApiClient } from '../../lib/api-client.js';

export const taskCommand = new Command('task')
  .description('Manage tasks');

taskCommand
  .command('create')
  .description('Create a new task')
  .requiredOption('-t, --title <title>', 'Task title')
  .option('-d, --description <description>', 'Task description')
  .option('-p, --phase <phase>', 'Task phase')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    const result = await client.createTask(options.title, options.description, options.phase);

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    console.log(chalk.green('Task created successfully'));
    console.log(chalk.gray('Task ID:'), result.data?.taskId);
  });

taskCommand
  .command('assign <taskId> <agentId>')
  .description('Assign a task to an agent')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (taskId, agentId, options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    const result = await client.assignTask(taskId, agentId);

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    console.log(chalk.green('Task assigned'));
    console.log(`  Task: ${chalk.cyan(taskId)}`);
    console.log(`  Agent: ${chalk.cyan(agentId)}`);
  });

taskCommand
  .command('list')
  .description('List all tasks')
  .option('--status <status>', 'Filter by status')
  .option('--json', 'Output as JSON')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    const result = await client.listTasks();

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    let tasks = result.data?.tasks || [];

    // Filter by status if specified
    if (options.status) {
      tasks = tasks.filter((t) => t.status === options.status);
    }

    if (options.json) {
      console.log(JSON.stringify(tasks, null, 2));
      return;
    }

    if (tasks.length === 0) {
      console.log(chalk.yellow('No tasks found'));
      return;
    }

    console.log(chalk.bold('Tasks:'));
    for (const task of tasks) {
      const statusColor = getStatusColor(task.status);
      console.log(`  ${chalk.cyan(task.taskId)}: ${task.title}`);
      console.log(`    Status: ${statusColor(task.status)}`);
      if (task.assignedTo) {
        console.log(`    Assigned to: ${task.assignedTo}`);
      }
      if (task.phase) {
        console.log(`    Phase: ${task.phase}`);
      }
      if (task.description) {
        const desc = task.description.length > 60 ? task.description.substring(0, 60) + '...' : task.description;
        console.log(`    Description: ${chalk.gray(desc)}`);
      }
    }
  });

taskCommand
  .command('status <taskId>')
  .description('Get task details')
  .option('--json', 'Output as JSON')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (taskId, options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    const result = await client.getTask(taskId);

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    const task = result.data?.task;

    if (options.json) {
      console.log(JSON.stringify(task, null, 2));
      return;
    }

    if (!task) {
      console.error(chalk.red('Task not found'));
      process.exit(1);
    }

    const statusColor = getStatusColor(task.status);
    console.log(chalk.bold('Task:'), chalk.cyan(task.taskId));
    console.log(`  Title: ${task.title}`);
    console.log(`  Status: ${statusColor(task.status)}`);
    if (task.description) {
      console.log(`  Description: ${task.description}`);
    }
    if (task.assignedTo) {
      console.log(`  Assigned to: ${task.assignedTo}`);
    }
    if (task.phase) {
      console.log(`  Phase: ${task.phase}`);
    }
    if (task.dependencies && task.dependencies.length > 0) {
      console.log(`  Dependencies: ${task.dependencies.join(', ')}`);
    }
    if (task.acceptanceCriteria && task.acceptanceCriteria.length > 0) {
      console.log(`  Acceptance Criteria:`);
      for (const criterion of task.acceptanceCriteria) {
        console.log(`    - ${criterion}`);
      }
    }
    console.log(`  Created: ${task.createdAt}`);
    console.log(`  Updated: ${task.updatedAt}`);
  });

taskCommand
  .command('update <taskId>')
  .description('Update task status')
  .option('-s, --status <status>', 'New status (proposed, ready, in_progress, verify, done, paused, canceled)')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (taskId, options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    if (!options.status) {
      console.error(chalk.red('Error:'), 'No status provided. Use --status <status>');
      process.exit(1);
    }

    const validStatuses = ['proposed', 'ready', 'in_progress', 'verify', 'done', 'paused', 'canceled'];
    if (!validStatuses.includes(options.status)) {
      console.error(chalk.red('Error:'), `Invalid status. Must be one of: ${validStatuses.join(', ')}`);
      process.exit(1);
    }

    const result = await client.updateTask(taskId, { status: options.status });

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    console.log(chalk.green('Task updated'));
    console.log(`  Task: ${chalk.cyan(taskId)}`);
    console.log(`  Status: ${getStatusColor(options.status)(options.status)}`);
  });

function getStatusColor(status: string) {
  switch (status) {
    case 'done':
      return chalk.green;
    case 'in_progress':
      return chalk.blue;
    case 'verify':
      return chalk.yellow;
    case 'ready':
      return chalk.cyan;
    case 'proposed':
      return chalk.gray;
    case 'paused':
      return chalk.yellow;
    case 'canceled':
      return chalk.red;
    default:
      return chalk.white;
  }
}
