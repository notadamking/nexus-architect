import { Command } from 'commander';
import chalk from 'chalk';
import { getApiClient } from '../../lib/api-client.js';

export const timelineCommand = new Command('timeline')
  .description('Timeline and event management commands');

// List events
timelineCommand
  .command('list')
  .description('List events from the timeline')
  .option('--from <seq>', 'Starting sequence number')
  .option('--to <seq>', 'Ending sequence number')
  .option('--type <types>', 'Comma-separated event types to filter')
  .option('--actor <actors>', 'Comma-separated actor IDs to filter')
  .option('--limit <n>', 'Maximum number of events to return', '50')
  .option('--json', 'Output as JSON')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({
      host: options.host,
      port: options.port ? parseInt(options.port) : undefined,
    });

    const result = await client.getEvents({
      from: options.from ? parseInt(options.from) : undefined,
      to: options.to ? parseInt(options.to) : undefined,
      types: options.type,
      actorIds: options.actor,
      limit: parseInt(options.limit),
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

    console.log(chalk.bold(`Events (${data.events.length} of ${data.total})`));
    console.log('');

    for (const event of data.events) {
      const time = new Date(event.ts).toLocaleTimeString();
      const actorIcon = event.actor.kind === 'human' ? '👤' : event.actor.kind === 'agent' ? '🤖' : '🖥️';
      console.log(
        chalk.gray(`#${event.seq}`) +
          ' ' +
          chalk.cyan(time) +
          ' ' +
          chalk.yellow(event.type) +
          ' ' +
          `${actorIcon} ${event.actor.id}`
      );
    }
  });

// Show a single event
timelineCommand
  .command('show <seq>')
  .description('Show details of a specific event')
  .option('--context <n>', 'Number of events before and after to show', '0')
  .option('--json', 'Output as JSON')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (seq, options) => {
    const client = getApiClient({
      host: options.host,
      port: options.port ? parseInt(options.port) : undefined,
    });

    const context = options.context !== '0' ? parseInt(options.context) : undefined;
    const result = await client.getEvent(parseInt(seq), context);

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    if (options.json) {
      console.log(JSON.stringify(result.data, null, 2));
      return;
    }

    const data = result.data!;

    if (data.before && data.before.length > 0) {
      console.log(chalk.gray('--- Before ---'));
      for (const e of data.before as Array<{ seq: number; type: string }>) {
        console.log(chalk.gray(`  #${e.seq} ${e.type}`));
      }
      console.log('');
    }

    const event = data.event;
    if (event) {
      console.log(chalk.bold(`Event #${event.seq}`));
      console.log('');
      console.log(chalk.cyan('Type:'), event.type);
      console.log(chalk.cyan('Time:'), new Date(event.ts).toISOString());
      console.log(chalk.cyan('Actor:'), `${event.actor.kind}:${event.actor.id}`);
      console.log(chalk.cyan('Data:'));
      console.log(JSON.stringify(event.data, null, 2));
    }

    if (data.after && data.after.length > 0) {
      console.log('');
      console.log(chalk.gray('--- After ---'));
      for (const e of data.after as Array<{ seq: number; type: string }>) {
        console.log(chalk.gray(`  #${e.seq} ${e.type}`));
      }
    }
  });

// Get summary
timelineCommand
  .command('summary')
  .description('Get aggregated event summary')
  .option('--group-by <field>', 'Group by: type, actor, hour')
  .option('--json', 'Output as JSON')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({
      host: options.host,
      port: options.port ? parseInt(options.port) : undefined,
    });

    const result = await client.getEventSummary();

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    if (options.json) {
      console.log(JSON.stringify(result.data, null, 2));
      return;
    }

    const summary = result.data!;

    console.log(chalk.bold('Event Summary'));
    console.log('');
    console.log(chalk.cyan('Total Events:'), summary.totalEvents);
    console.log(chalk.cyan('Sequence Range:'), `${summary.firstSeq} - ${summary.lastSeq}`);
    console.log(chalk.cyan('Checkpoints:'), summary.checkpoints);

    if (summary.firstTimestamp && summary.lastTimestamp) {
      console.log(chalk.cyan('Time Range:'));
      console.log('  First:', new Date(summary.firstTimestamp).toISOString());
      console.log('  Last:', new Date(summary.lastTimestamp).toISOString());
    }

    console.log('');
    console.log(chalk.bold('By Type:'));
    const sortedTypes = Object.entries(summary.byType).sort((a, b) => b[1] - a[1]);
    for (const [type, count] of sortedTypes.slice(0, 10)) {
      const bar = '█'.repeat(Math.min(20, Math.round((count / summary.totalEvents) * 40)));
      console.log(`  ${type.padEnd(25)} ${count.toString().padStart(5)} ${chalk.cyan(bar)}`);
    }

    console.log('');
    console.log(chalk.bold('By Actor:'));
    const sortedActors = Object.entries(summary.byActor).sort((a, b) => b[1] - a[1]);
    for (const [actor, count] of sortedActors.slice(0, 10)) {
      const bar = '█'.repeat(Math.min(20, Math.round((count / summary.totalEvents) * 40)));
      console.log(`  ${actor.padEnd(25)} ${count.toString().padStart(5)} ${chalk.cyan(bar)}`);
    }
  });

// Create marker
timelineCommand
  .command('mark')
  .description('Create a timeline marker')
  .requiredOption('-l, --label <label>', 'Marker label')
  .option('-t, --type <type>', 'Marker type: milestone, error, decision, rollback, custom', 'custom')
  .option('-d, --description <desc>', 'Marker description')
  .option('--link <seq>', 'Link to a specific event sequence')
  .option('--host <host>', 'Engine host')
  .option('--port <port>', 'Engine port')
  .action(async (options) => {
    const client = getApiClient({
      host: options.host,
      port: options.port ? parseInt(options.port) : undefined,
    });

    const result = await client.createTimelineMarker({
      label: options.label,
      markerType: options.type as 'milestone' | 'error' | 'decision' | 'rollback' | 'custom',
      description: options.description,
      linkedEventSeq: options.link ? parseInt(options.link) : undefined,
    });

    if (!result.success) {
      console.error(chalk.red('Error:'), result.error);
      process.exit(1);
    }

    console.log(chalk.green('Marker created:'), result.data!.markerId);
  });
