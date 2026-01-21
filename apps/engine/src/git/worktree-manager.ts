import { join } from 'path';
import { mkdir, rm, access, stat, readFile, writeFile } from 'fs/promises';
import { simpleGit, type SimpleGit } from 'simple-git';
import type { GitMode } from '@nexus/shared';

export class WorktreeManager {
  private nexusDir: string;
  private git!: SimpleGit;
  private repoRoot: string;
  private _gitMode: GitMode = 'none';

  constructor(nexusDir: string) {
    this.nexusDir = nexusDir;
    this.repoRoot = join(nexusDir, '..');
  }

  get gitMode(): GitMode {
    return this._gitMode;
  }

  get shadowGitDir(): string {
    return join(this.nexusDir, 'git');
  }

  get worktreesDir(): string {
    return join(this.nexusDir, 'workspaces', 'worktrees');
  }

  get integrationBranch(): string {
    return 'nexus/integration';
  }

  async detectGitMode(): Promise<GitMode> {
    const gitPath = join(this.repoRoot, '.git');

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

    // Check if shadow git exists without .git file (recovery case)
    try {
      await access(this.shadowGitDir);
      return 'shadow';
    } catch {
      return 'none';
    }
  }

  private async repairShadowGitFile(): Promise<void> {
    // Recreate the .git file pointing to shadow git
    const gitPath = join(this.repoRoot, '.git');
    const gitFileContent = `gitdir: .nexus/git\n`;
    await writeFile(gitPath, gitFileContent);
    console.log('Repaired .git file pointing to shadow git');
  }

  async initialize(): Promise<void> {
    // Detect git mode
    this._gitMode = await this.detectGitMode();

    if (this._gitMode === 'none') {
      throw new Error('No git repository found. Run "nexus init" first.');
    }

    // Recovery: if shadow git exists but .git file is missing, recreate it
    if (this._gitMode === 'shadow') {
      const gitPath = join(this.repoRoot, '.git');
      try {
        await access(gitPath);
      } catch {
        await this.repairShadowGitFile();
      }
    }

    // Initialize simpleGit - works the same for both native and shadow git
    // since the .git file handles the gitdir redirection
    this.git = simpleGit(this.repoRoot);

    // Ensure worktrees directory exists
    await mkdir(this.worktreesDir, { recursive: true });

    // Ensure integration branch exists
    try {
      await this.git.revparse(['--verify', this.integrationBranch]);
    } catch {
      // Branch doesn't exist, create it from current HEAD
      console.log(`Creating integration branch: ${this.integrationBranch}`);
      const currentBranch = await this.git.revparse(['--abbrev-ref', 'HEAD']);
      await this.git.branch([this.integrationBranch, currentBranch.trim()]);
    }
  }

  async createWorktree(agentId: string, taskId: string): Promise<string> {
    const branchName = this.getBranchName(agentId, taskId);
    const worktreePath = this.getWorktreePath(agentId, taskId);

    console.log(`Creating worktree for ${agentId}/${taskId} at ${worktreePath}`);

    // Create the directory structure
    await mkdir(join(this.worktreesDir, agentId), { recursive: true });

    // Check if branch exists
    let branchExists = false;
    try {
      await this.git.revparse(['--verify', branchName]);
      branchExists = true;
    } catch {
      branchExists = false;
    }

    if (branchExists) {
      // Add worktree with existing branch
      await this.git.raw(['worktree', 'add', worktreePath, branchName]);
    } else {
      // Create new branch from integration branch and add worktree
      await this.git.raw([
        'worktree',
        'add',
        '-b',
        branchName,
        worktreePath,
        this.integrationBranch,
      ]);
    }

    console.log(`Worktree created: ${worktreePath}`);
    return worktreePath;
  }

  async removeWorktree(agentId: string, taskId: string): Promise<void> {
    const worktreePath = this.getWorktreePath(agentId, taskId);

    console.log(`Removing worktree: ${worktreePath}`);

    try {
      // Check if worktree exists
      await access(worktreePath);

      // Remove worktree
      await this.git.raw(['worktree', 'remove', worktreePath, '--force']);
    } catch (error) {
      // Worktree doesn't exist or already removed
      console.log(`Worktree not found or already removed: ${worktreePath}`);
    }
  }

  async integrate(
    agentId: string,
    taskId: string,
    message: string
  ): Promise<{ success: boolean; commitHash?: string; conflicts?: string[] }> {
    const branchName = this.getBranchName(agentId, taskId);
    const worktreePath = this.getWorktreePath(agentId, taskId);

    console.log(`Integrating ${branchName} into ${this.integrationBranch}`);

    // Create git instance for integration branch
    const integrationGit = simpleGit(this.repoRoot);

    // First, check out integration branch
    await integrationGit.checkout(this.integrationBranch);

    try {
      // Attempt merge
      await integrationGit.merge([branchName, '--no-ff', '-m', message]);

      // Get the merge commit hash
      const log = await integrationGit.log({ maxCount: 1 });
      const commitHash = log.latest?.hash;

      console.log(`Integration successful: ${commitHash}`);
      return { success: true, commitHash };
    } catch (error) {
      // Merge conflict
      console.log(`Integration conflict detected`);

      // Get conflict info
      const status = await integrationGit.status();
      const conflicts = status.conflicted;

      // Abort the merge
      await integrationGit.merge(['--abort']);

      return { success: false, conflicts };
    }
  }

  async createTimeTravelWorktree(checkpointHash: string): Promise<string> {
    const timestamp = Date.now();
    const worktreePath = join(this.worktreesDir, 'time-travel', `checkpoint-${timestamp}`);

    await mkdir(join(this.worktreesDir, 'time-travel'), { recursive: true });

    // Create detached HEAD worktree at the checkpoint
    await this.git.raw([
      'worktree',
      'add',
      '--detach',
      worktreePath,
      checkpointHash,
    ]);

    console.log(`Time travel worktree created at ${checkpointHash}: ${worktreePath}`);
    return worktreePath;
  }

  async removeTimeTravelWorktree(worktreePath: string): Promise<void> {
    try {
      await this.git.raw(['worktree', 'remove', worktreePath, '--force']);
    } catch {
      // Already removed
    }
  }

  async getWorktreeStatus(agentId: string, taskId: string): Promise<{
    exists: boolean;
    branch?: string;
    clean?: boolean;
    changes?: number;
  }> {
    const worktreePath = this.getWorktreePath(agentId, taskId);

    try {
      await access(worktreePath);
    } catch {
      return { exists: false };
    }

    const worktreeGit = simpleGit(worktreePath);
    const status = await worktreeGit.status();

    return {
      exists: true,
      branch: status.current || undefined,
      clean: status.isClean(),
      changes: status.files.length,
    };
  }

  async commitChanges(
    agentId: string,
    taskId: string,
    message: string
  ): Promise<string | null> {
    const worktreePath = this.getWorktreePath(agentId, taskId);
    const worktreeGit = simpleGit(worktreePath);

    const status = await worktreeGit.status();
    if (status.isClean()) {
      return null; // Nothing to commit
    }

    // Stage all changes
    await worktreeGit.add('.');

    // Commit
    const result = await worktreeGit.commit(message);
    return result.commit;
  }

  private getBranchName(agentId: string, taskId: string): string {
    return `nexus/agent/${agentId}/${taskId}`;
  }

  private getWorktreePath(agentId: string, taskId: string): string {
    return join(this.worktreesDir, agentId, taskId);
  }
}
