import { Command } from 'commander';
import { mkdir, writeFile, access, readFile, stat } from 'fs/promises';
import { join } from 'path';
import { createInterface } from 'readline';
import chalk from 'chalk';
import ora from 'ora';
import { simpleGit } from 'simple-git';
import {
  DEFAULT_NEXUS_CONFIG,
  DEFAULT_FLEET_CONFIG,
  DEFAULT_UI_CONFIG,
  DEFAULT_POLICY_CONFIG,
  SCHEMA_VERSION,
  type GitMode,
} from '@nexus/shared';

/**
 * Prompt the user for confirmation
 */
async function confirm(message: string): Promise<boolean> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(message, (answer) => {
      rl.close();
      const normalized = answer.toLowerCase().trim();
      resolve(normalized === 'y' || normalized === 'yes');
    });
  });
}

export const initCommand = new Command('init')
  .description('Initialize a Nexus Architect workspace in the current directory')
  .option('-f, --force', 'Overwrite existing .nexus directory')
  .option('-y, --yes', 'Skip confirmation prompts')
  .action(async (options) => {
    // Use INIT_CWD (set by pnpm to original working directory) or fall back to cwd
    const cwd = process.env.INIT_CWD || process.cwd();
    const nexusDir = join(cwd, '.nexus');
    const spinner = ora('Initializing Nexus Architect...').start();

    try {
      // Check if .nexus already exists
      try {
        await access(nexusDir);
        if (!options.force) {
          spinner.fail('.nexus directory already exists. Use --force to overwrite.');
          process.exit(1);
        }
        spinner.text = 'Overwriting existing .nexus directory...';
      } catch {
        // Directory doesn't exist, proceed
      }

      // Create directory structure
      spinner.text = 'Creating directory structure...';
      await mkdir(join(nexusDir, 'config'), { recursive: true });
      await mkdir(join(nexusDir, 'views'), { recursive: true });
      await mkdir(join(nexusDir, 'runs'), { recursive: true });
      await mkdir(join(nexusDir, 'workspaces', 'worktrees'), { recursive: true });
      await mkdir(join(nexusDir, 'cache'), { recursive: true });

      // Write VERSION file
      spinner.text = 'Writing configuration files...';
      await writeFile(join(nexusDir, 'VERSION'), SCHEMA_VERSION);

      // Detect git mode before writing config
      spinner.text = 'Detecting git configuration...';
      let gitMode = await detectGitMode(cwd);

      // Warn user if no git repository exists
      if (gitMode === 'none' && !options.yes) {
        spinner.stop();

        console.log('\n' + chalk.yellow.bold('Warning: No git repository detected'));
        console.log('');
        console.log('Nexus Architect uses git worktrees to isolate agent changes.');
        console.log('Since this directory is not a git repository, Nexus will create');
        console.log('a ' + chalk.cyan('shadow git repository') + ' inside .nexus/git/ to track changes.');
        console.log('');
        console.log(chalk.dim('The shadow git will:'));
        console.log(chalk.dim('  - Store git data in .nexus/git/ (hidden from your project)'));
        console.log(chalk.dim('  - Create a .git file pointing to .nexus/git/'));
        console.log(chalk.dim('  - Commit ALL existing files as an initial baseline'));
        console.log('');
        console.log(chalk.bold('Recommended:') + ' Set up a proper git repository first to control');
        console.log('what gets tracked. This ensures build artifacts, dependencies, and');
        console.log('secrets are excluded from agent worktrees.');
        console.log('');
        console.log(chalk.bold('Steps:'));
        console.log('');
        console.log('  ' + chalk.cyan('1.') + ' Initialize git:');
        console.log('     ' + chalk.dim('git init'));
        console.log('');
        console.log('  ' + chalk.cyan('2.') + ' Create .gitignore with common exclusions:');
        console.log(chalk.dim('     # Dependencies'));
        console.log(chalk.dim('     node_modules/'));
        console.log(chalk.dim('     venv/'));
        console.log(chalk.dim(''));
        console.log(chalk.dim('     # Build outputs'));
        console.log(chalk.dim('     dist/'));
        console.log(chalk.dim('     build/'));
        console.log(chalk.dim('     *.pyc'));
        console.log(chalk.dim(''));
        console.log(chalk.dim('     # Environment & secrets'));
        console.log(chalk.dim('     .env'));
        console.log(chalk.dim('     .env.*'));
        console.log(chalk.dim('     *.pem'));
        console.log(chalk.dim(''));
        console.log(chalk.dim('     # IDE & OS files'));
        console.log(chalk.dim('     .idea/'));
        console.log(chalk.dim('     .vscode/'));
        console.log(chalk.dim('     .DS_Store'));
        console.log('');
        console.log('  ' + chalk.cyan('3.') + ' Commit your code:');
        console.log('     ' + chalk.dim('git add .'));
        console.log('     ' + chalk.dim('git commit -m "Initial commit"'));
        console.log('');
        console.log('  ' + chalk.cyan('4.') + ' Run nexus init again:');
        console.log('     ' + chalk.dim('nexus init'));
        console.log('');
        console.log(chalk.dim('Note: Nexus will automatically add .nexus/cache/, .nexus/workspaces/,'));
        console.log(chalk.dim('and .nexus/git/ to your .gitignore.'));
        console.log('');

        const shouldContinue = await confirm('Continue with shadow git anyway? [y/N] ');

        if (!shouldContinue) {
          console.log('\nInitialization cancelled.');
          console.log('Set up git with a proper .gitignore, then run ' + chalk.cyan('nexus init') + ' again.');
          process.exit(0);
        }

        console.log('');
        spinner.start('Continuing initialization...');
      }

      // Write config files with git mode
      const nexusConfig = { ...DEFAULT_NEXUS_CONFIG, gitMode };
      await writeFile(
        join(nexusDir, 'config', 'nexus.json'),
        JSON.stringify(nexusConfig, null, 2)
      );
      await writeFile(
        join(nexusDir, 'config', 'fleet.json'),
        JSON.stringify(DEFAULT_FLEET_CONFIG, null, 2)
      );
      await writeFile(
        join(nexusDir, 'config', 'ui.json'),
        JSON.stringify(DEFAULT_UI_CONFIG, null, 2)
      );
      await writeFile(
        join(nexusDir, 'config', 'policy.json'),
        JSON.stringify(DEFAULT_POLICY_CONFIG, null, 2)
      );

      // Write initial empty views
      await writeFile(join(nexusDir, 'views', 'tasks.json'), JSON.stringify([], null, 2));
      await writeFile(join(nexusDir, 'views', 'agents.json'), JSON.stringify([], null, 2));
      await writeFile(join(nexusDir, 'views', 'locks.json'), JSON.stringify({ leases: [] }, null, 2));
      await writeFile(join(nexusDir, 'views', 'plan.json'), JSON.stringify(null, null, 2));
      await writeFile(join(nexusDir, 'views', 'chat.md'), '# Discussion\n\n');
      await writeFile(join(nexusDir, 'views', 'knowledge.md'), '# Knowledge Base\n\n');

      // Create AGENTS.md if it doesn't exist
      const agentsMdPath = join(cwd, 'AGENTS.md');
      try {
        await access(agentsMdPath);
      } catch {
        spinner.text = 'Creating AGENTS.md...';
        await writeFile(agentsMdPath, getDefaultAgentsMd());
      }

      // Update .gitignore
      spinner.text = 'Updating .gitignore...';
      const gitignorePath = join(cwd, '.gitignore');
      let gitignoreContent = '';
      try {
        gitignoreContent = await readFile(gitignorePath, 'utf-8');
      } catch {
        // File doesn't exist
      }

      const nexusIgnores = [
        '# Nexus Architect',
        '.nexus/cache/',
        '.nexus/workspaces/worktrees/',
        '.nexus/git/',
      ];

      const missingIgnores = nexusIgnores.filter(
        (line) => !gitignoreContent.includes(line.replace('# ', ''))
      );

      if (missingIgnores.length > 0) {
        const newContent = gitignoreContent
          ? gitignoreContent.trimEnd() + '\n\n' + missingIgnores.join('\n') + '\n'
          : missingIgnores.join('\n') + '\n';
        await writeFile(gitignorePath, newContent);
      }

      // Initialize shadow git if no git repository exists
      if (gitMode === 'none') {
        spinner.text = 'Initializing shadow git repository...';
        await initializeShadowGit(cwd, nexusDir);
        gitMode = 'shadow';

        // Update the config with the new git mode
        const updatedConfig = { ...DEFAULT_NEXUS_CONFIG, gitMode };
        await writeFile(
          join(nexusDir, 'config', 'nexus.json'),
          JSON.stringify(updatedConfig, null, 2)
        );
      }

      spinner.succeed('Nexus Architect initialized successfully!');

      console.log('\n' + chalk.bold('Created:'));
      console.log('  .nexus/');
      console.log('    config/');
      console.log('      nexus.json    - Run settings, checkpoint cadence');
      console.log('      fleet.json    - Agent definitions');
      console.log('      ui.json       - Layout, focus modes');
      console.log('      policy.json   - Security policies, redaction');
      console.log('    views/          - Derived views (auto-updated)');
      console.log('    runs/           - Event logs and artifacts');
      console.log('    VERSION         - Schema version');
      if (gitMode === 'shadow') {
        console.log('    git/            - Shadow git repository');
      }

      console.log('\n' + chalk.bold('Git mode:') + ' ' + chalk.cyan(gitMode));
      if (gitMode === 'shadow') {
        console.log('  Shadow git repository created for worktree support.');
        console.log('  Note: Review your .gitignore before adding more files.');
      }

      console.log('\n' + chalk.bold('Next steps:'));
      console.log('  1. Review and customize .nexus/config/ files');
      console.log('  2. Run ' + chalk.cyan('pnpm nexus dev') + ' to start the engine and UI');
    } catch (error) {
      spinner.fail('Failed to initialize Nexus Architect');
      console.error(chalk.red(String(error)));
      process.exit(1);
    }
  });

async function detectGitMode(cwd: string): Promise<GitMode> {
  const gitPath = join(cwd, '.git');

  try {
    const gitStat = await stat(gitPath);
    if (gitStat.isDirectory()) {
      return 'native'; // Real git repo with .git directory
    } else if (gitStat.isFile()) {
      // .git file - could be our shadow git or external gitdir
      const content = await readFile(gitPath, 'utf-8');
      if (content.includes('.nexus/git')) {
        return 'shadow'; // Our managed shadow git
      }
      return 'native'; // Some other gitdir setup
    }
  } catch {
    // No .git at all
  }

  return 'none';
}

async function initializeShadowGit(cwd: string, nexusDir: string): Promise<void> {
  const gitDir = join(nexusDir, 'git');

  // Create git directory inside .nexus
  await mkdir(gitDir, { recursive: true });

  // Initialize with separate git directory
  const git = simpleGit(cwd);
  await git.init({ '--separate-git-dir': gitDir });

  // Stage all existing files and create initial commit
  // This provides a complete baseline for worktrees
  await git.add('.');
  await git.commit('[nexus] Initial commit', { '--allow-empty': null });
}

function getDefaultAgentsMd(): string {
  return `# AGENTS.md — Nexus Architect Protocol

This repository is orchestrated by Nexus Architect for multi-agent software development.

## Workspace Structure

- \`.nexus/\` - Nexus state (do not modify manually)
  - \`config/\` - Configuration files
  - \`views/\` - Derived views (auto-generated)
  - \`runs/\` - Event logs and artifacts

## Agent Roles

### Planning Agent
- Produces and updates the Plan DAG
- Assigns tasks to worker agents
- Coordinates integration order

### Worker Agents
- Implement tasks in isolated git worktrees
- Operate under \`.nexus/workspaces/worktrees/\`
- Produce patches and notes

### Verifier Agent
- Runs tests and lints
- Certifies "green checkpoints"
- Prevents integration of broken states

## Policies

- Workers must NEVER write to \`.nexus/**\`
- Workers must NEVER access \`.env\` or similar secret files
- All work happens in isolated worktrees
- Integration requires verification to pass

## Commands

- \`nexus init\` - Initialize workspace
- \`nexus dev\` - Start engine and UI
- \`nexus engine\` - Start engine only
`;
}
