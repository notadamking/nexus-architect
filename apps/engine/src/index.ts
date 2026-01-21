#!/usr/bin/env node

import { parseArgs } from 'util';
import { Engine } from './engine.js';

const { values } = parseArgs({
  options: {
    port: { type: 'string', short: 'p', default: '47800' },
    host: { type: 'string', short: 'h', default: '127.0.0.1' },
    simulate: { type: 'boolean', default: false },
  },
});

const port = parseInt(values.port || process.env.NEXUS_ENGINE_PORT || '47800', 10);
const host = values.host || process.env.NEXUS_ENGINE_HOST || '127.0.0.1';
const simulate = values.simulate || process.env.NEXUS_SIMULATE === '1';

async function main() {
  const engine = new Engine({
    port,
    host,
    simulate,
    cwd: process.env.NEXUS_CWD || process.cwd(),
  });

  // Handle shutdown
  const shutdown = async () => {
    console.log('\nShutting down engine...');
    await engine.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  try {
    await engine.start();
  } catch (error) {
    console.error('Failed to start engine:', error);
    process.exit(1);
  }
}

main();
