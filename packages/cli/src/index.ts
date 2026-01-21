#!/usr/bin/env node

import { Command } from 'commander';
import { initCommand } from './commands/init.js';
import { devCommand } from './commands/dev.js';
import { engineCommand } from './commands/engine.js';
import { ctlCommand } from './commands/ctl.js';

const program = new Command();

program
  .name('nexus')
  .description('Nexus Architect - Local-first War Room for AI coding agents')
  .version('0.1.0');

program.addCommand(initCommand);
program.addCommand(devCommand);
program.addCommand(engineCommand);
program.addCommand(ctlCommand);

program.parse();
