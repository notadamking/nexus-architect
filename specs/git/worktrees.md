# Git Integration Specification

Nexus Architect uses git for checkpoints and per-agent workspace isolation via worktrees.

**Location:** `apps/engine/src/git/worktree-manager.ts`

---

## Git Modes

| Mode | Description | Detection |
|------|-------------|-----------|
| `native` | Real `.git` directory exists | `.git/` is a directory |
| `shadow` | Managed git in `.nexus/git/` | `.git` is a file pointing to `.nexus/git/` |
| `none` | Not a git repository | No `.git` present |

### Shadow Git

For projects without existing git:
1. `nexus init` prompts for shadow git initialization
2. Creates `.nexus/git/` as separate git directory
3. Creates `.git` file with `gitdir: .nexus/git/`
4. Commits existing files as baseline

---

## Branching Model

```
main (or trunk)                    # Stable baseline
  │
  ├── nexus/integration            # Planner-controlled integration branch
  │     │
  │     ├── nexus/agent/A1/T-101   # Agent A1, Task T-101
  │     │
  │     ├── nexus/agent/A2/T-102   # Agent A2, Task T-102
  │     │
  │     └── nexus/agent/A1/T-103   # Agent A1, Task T-103
  │
  └── (feature branches)           # Regular development
```

### Branch Naming

| Branch Type | Pattern | Example |
|-------------|---------|---------|
| Integration | `nexus/integration` | `nexus/integration` |
| Agent Work | `nexus/agent/<agentId>/<taskId>` | `nexus/agent/A_abc123/T_def456` |

---

## Worktree Lifecycle

### Create Worktree

When spawning an agent with a task:

```typescript
await worktreeManager.createWorktree(agentId, taskId)
```

1. Compute branch name: `nexus/agent/{agentId}/{taskId}`
2. Create directory: `.nexus/workspaces/worktrees/{agentId}/{taskId}/`
3. Check if branch exists
4. Run: `git worktree add [-b] <path> <branch>`

### Remove Worktree

When terminating an agent:

```typescript
await worktreeManager.removeWorktree(agentId, taskId)
```

Runs: `git worktree remove --force <path>`

### Worktree Location

```
.nexus/workspaces/worktrees/
└── <agentId>/
    └── <taskId>/
        └── (full working copy)
```

---

## Integration Flow

When task is ready to integrate:

```typescript
const result = await worktreeManager.integrate(agentId, taskId, message)
```

### Steps

1. Checkout integration branch
2. Attempt merge with `--no-ff`:
   ```bash
   git merge --no-ff nexus/agent/<agentId>/<taskId> -m "<message>"
   ```
3. **On success:**
   - Return `{ success: true, commitHash }`
   - Emit `IntegrationCompleted` event
4. **On conflict:**
   - Abort merge: `git merge --abort`
   - Return `{ success: false, conflicts: [...] }`
   - Emit `IntegrationBlocked` event

### Conflict Handling

When integration fails:
- `IntegrationBlocked` event includes conflict details
- Planner can assign to Resolver Agent
- Or escalate to human operator
- UI shows conflicts in EscalationsInbox

---

## Checkpoint Strategy

### Checkpoint Triggers

| Reason | When |
|--------|------|
| `task_complete` | Task status → `done` |
| `green` | Verification passed |
| `manual` | User clicks "Checkpoint" |
| `time_based` | Interval elapsed (if enabled) |

### Checkpoint Process

```typescript
await checkpointManager.createCheckpoint({
  reason: 'task_complete',
  taskId: 'T_abc123',
  description: 'Completed authentication feature'
})
```

1. **Secret scanning** (unless `force: true`)
   - Check staged files for secret patterns
   - Block if secrets found
2. **Stage views:**
   ```bash
   git add .nexus/views/*
   ```
3. **Create commit:**
   ```bash
   git commit --allow-empty -m "[nexus] Task complete: T_abc123"
   ```
4. **Record in manifest:**
   - Add to `.nexus/runs/<runId>/checkpoints.json`
5. **Emit event:** `CheckpointCreated`

### Commit Message Format

```
[nexus] Manual checkpoint
[nexus] Task complete: T_abc123
[nexus] Green build checkpoint
[nexus] Auto checkpoint
```

---

## Time-Travel via Worktrees

For historical viewing without disrupting active work:

```typescript
await worktreeManager.createTimeTravelWorktree(checkpointHash)
```

Creates detached worktree:
```bash
git worktree add --detach .nexus/workspaces/worktrees/time-travel/<checkpointId>/ <commitHash>
```

This allows:
- Viewing code at any checkpoint
- Running read-only commands
- No impact on active agent worktrees

---

## Worktree Status

Check worktree state:

```typescript
const status = await worktreeManager.getWorktreeStatus(agentId, taskId)
```

Returns:
```typescript
{
  exists: boolean
  branch: string
  clean: boolean        // No uncommitted changes
  changes: string[]     // List of changed files
}
```

---

## Committing in Worktrees

Agents can commit within their worktree:

```typescript
await worktreeManager.commitChanges(agentId, taskId, message)
```

1. Stage all changes: `git add -A`
2. Commit: `git commit -m "<message>"`

These are local commits on the agent's branch, not checkpoint commits.

---

## Git Mode Detection

```typescript
async detectGitMode(): Promise<'native' | 'shadow' | 'none'>
```

1. Check if `.git` exists
2. If directory → `native`
3. If file → read and check if points to `.nexus/git/` → `shadow`
4. Otherwise → `none`

### Shadow Git Repair

If `.git` file is missing but `.nexus/git/` exists:
```typescript
// Recreate .git file
fs.writeFileSync('.git', 'gitdir: .nexus/git/')
```

---

## Configuration

From `nexus.json`:

```json
{
  "branches": {
    "integration": "nexus/integration",
    "agentPrefix": "nexus/agent"
  }
}
```

---

## Source Files

| File | Description |
|------|-------------|
| `apps/engine/src/git/worktree-manager.ts` | WorktreeManager class |
| `apps/engine/src/checkpoints/checkpoint-manager.ts` | CheckpointManager class |
| `packages/cli/src/commands/init.ts` | Shadow git initialization |
