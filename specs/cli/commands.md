# CLI Commands Specification

The `@nexus/cli` package provides the main CLI interface for Nexus Architect.

**Binary:** `nexus`
**Location:** `packages/cli/`

---

## nexus init

Bootstrap a Nexus Architect workspace.

```bash
nexus init [options]
```

### Options

| Option | Description |
|--------|-------------|
| `-f, --force` | Overwrite existing `.nexus/` directory |
| `-y, --yes` | Skip confirmation prompts |

### Created Structure

```
.nexus/
├── VERSION                    # Schema version
├── config/
│   ├── nexus.json            # Engine config
│   ├── fleet.json            # Agent definitions
│   ├── ui.json               # UI layout
│   └── policy.json           # Security policies
├── views/
│   ├── tasks.json            # Empty array
│   ├── agents.json           # Empty array
│   ├── locks.json            # Empty leases
│   ├── plan.json             # null
│   ├── chat.md               # Empty
│   └── knowledge.md          # Empty
├── runs/                     # Event logs
├── workspaces/
│   └── worktrees/            # Agent workspaces
└── cache/                    # Runtime cache
```

### Git Integration

- Detects existing `.git/` (native) or `.git` file (shadow)
- If no git repository:
  - Prompts for shadow git initialization
  - Creates `.nexus/git/` as separate git directory
  - Commits existing files as baseline
- Creates `AGENTS.md` if missing
- Updates `.gitignore` with Nexus exclusions:
  ```
  .nexus/cache/
  .nexus/workspaces/worktrees/
  .nexus/git/
  ```

---

## nexus dev

Start Engine and UI together for development.

```bash
nexus dev [options]
```

### Options

| Option | Default | Description |
|--------|---------|-------------|
| `-p, --port <port>` | 47800 | Engine port |
| `--ui-port <port>` | 5173 | UI dev server port |
| `--no-open` | false | Don't open browser |

### Behavior

1. Resolves project working directory
2. Spawns Engine process:
   ```bash
   pnpm --filter @nexus/engine dev
   ```
3. Waits 1 second for Engine to start
4. Spawns UI process:
   ```bash
   pnpm --filter @nexus/ui dev --port <ui-port>
   ```
5. Opens browser after 2 seconds (unless `--no-open`)

### Environment Variables

| Variable | Value |
|----------|-------|
| `NEXUS_ENGINE_PORT` | Engine port |
| `NEXUS_CWD` | Project directory |
| `VITE_ENGINE_URL` | `ws://127.0.0.1:{port}/ws` |
| `NODE_ENV` | `development` |

### Output

```
🚀 Starting Nexus Architect Development Environment

Starting Engine on port 47800...
Starting UI on port 5173...

✓ Development environment starting
  Engine: http://127.0.0.1:47800
  UI:     http://localhost:5173

Press Ctrl+C to stop
```

---

## nexus engine

Start Engine as standalone process.

```bash
nexus engine [options]
```

### Options

| Option | Default | Description |
|--------|---------|-------------|
| `-p, --port <port>` | 47800 | Port to bind (0 for auto) |
| `-h, --host <host>` | 127.0.0.1 | Host to bind |
| `--simulate` | false | Run with fake agents |

### Environment Variables

| Variable | Value |
|----------|-------|
| `NEXUS_CWD` | Project directory |
| `NEXUS_ENGINE_PORT` | Specified port |
| `NEXUS_ENGINE_HOST` | Specified host |
| `NEXUS_SIMULATE` | `1` if simulate flag set |

### Spawn Command

```bash
pnpm --filter @nexus/engine dev
```

Uses `stdio: 'inherit'` for direct passthrough.

---

## Environment Detection

The CLI resolves working directory using:

1. `INIT_CWD` environment variable (set by pnpm)
2. `process.cwd()` fallback

For monorepo detection, calculates root as 4 levels up from CLI package.

---

## Process Management

- Uses `child_process.spawn()` for subprocesses
- Handles `SIGINT` and `SIGTERM` for graceful shutdown
- Propagates exit codes from child processes
- Prefixes output with colored labels:
  - `[Engine]` (blue)
  - `[UI]` (green)
  - `[Error]` (red)

---

## Source Files

| File | Description |
|------|-------------|
| `packages/cli/bin/nexus.js` | Entry point shebang |
| `packages/cli/src/index.ts` | Commander program setup |
| `packages/cli/src/commands/init.ts` | `nexus init` |
| `packages/cli/src/commands/dev.ts` | `nexus dev` |
| `packages/cli/src/commands/engine.ts` | `nexus engine` |
