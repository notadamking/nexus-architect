import { Command } from 'commander';
import chalk from 'chalk';
import { getApiClient } from '../../lib/api-client.js';

export const messageCommand = new Command('message')
  .description('Send messages to agents');

messageCommand
  .command('send')
  .description('Send a message')
  .requiredOption('-c, --content <content>', 'Message content')
  .option('--to <target>', 'Target (agent:<id>, all, or human)', 'all')
  .option('--from <agentId>', 'Sender agent ID (marks message as coming from this agent)')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    // Parse target
    let target: { kind: 'agent' | 'all' | 'human' | 'channel'; ids?: string[]; channel?: string } | undefined;
    if (options.to) {
      if (options.to.startsWith('#')) {
        // Channel target (e.g., #blockers, #integration)
        const channelName = options.to.substring(1);
        if (!channelName) {
          console.error(chalk.red('Error:'), 'Channel name cannot be empty');
          process.exit(1);
        }
        target = { kind: 'channel', channel: channelName };
      } else if (options.to === 'all') {
        target = { kind: 'all' };
      } else if (options.to.startsWith('agent:')) {
        const agentId = options.to.substring(6);
        target = { kind: 'agent', ids: [agentId] };
      } else if (options.to === 'human') {
        target = { kind: 'human' };
      } else {
        // Assume it's an agent ID
        target = { kind: 'agent', ids: [options.to] };
      }
    }

    // Parse sender (from)
    let from: { kind: 'human' | 'agent' | 'system'; id: string } | undefined;
    if (options.from) {
      from = { kind: 'agent', id: options.from };
    }

    const result = await client.sendMessage(options.content, target, from);

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    console.log(chalk.green('Message sent'));
    console.log(chalk.gray('Message ID:'), result.data?.messageId);
  });

messageCommand
  .command('list')
  .description('List recent messages')
  .option('-n, --limit <count>', 'Number of messages to show', '20')
  .option('--json', 'Output as JSON')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({ host: options.host, port: options.port ? parseInt(options.port) : undefined });

    const result = await client.getMessages();

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    const limit = parseInt(options.limit);
    const messages = (result.data?.messages || []).slice(-limit);

    if (options.json) {
      console.log(JSON.stringify(messages, null, 2));
      return;
    }

    if (messages.length === 0) {
      console.log(chalk.yellow('No messages found'));
      return;
    }

    console.log(chalk.bold('Messages:'));
    for (const msg of messages) {
      const senderColor = msg.sender.kind === 'human' ? chalk.green : msg.sender.kind === 'agent' ? chalk.blue : chalk.gray;
      const sender = msg.sender.kind === 'human' ? 'User' : msg.sender.kind === 'agent' ? msg.sender.id : 'System';
      const time = new Date(msg.timestamp).toLocaleTimeString();

      // Format target label if present
      let targetLabel = '';
      if (msg.target) {
        if (msg.target.kind === 'all') {
          targetLabel = chalk.yellow(' -> @all');
        } else if (msg.target.kind === 'channel') {
          targetLabel = chalk.magenta(` -> #${msg.target.channel}`);
        } else if (msg.target.kind === 'human') {
          targetLabel = chalk.green(' -> @human');
        } else if (msg.target.kind === 'agent') {
          const agentIds = msg.target.ids?.map(id => `@${id}`).join(', ') || '';
          targetLabel = chalk.blue(` -> ${agentIds}`);
        }
      }

      console.log(`  ${chalk.gray(time)} ${senderColor(`[${sender}]`)}${targetLabel} ${msg.content.substring(0, 100)}${msg.content.length > 100 ? '...' : ''}`);
    }
  });
