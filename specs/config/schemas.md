# Configuration Schemas Specification

Configuration files in `.nexus/config/` control engine, UI, and policy behavior.

**Location:** `packages/shared/src/config/`

---

## NexusConfig

**File:** `.nexus/config/nexus.json`

Engine and run settings.

```typescript
interface NexusConfig {
  version: string                    // Schema version (default: "1.0.0")
  gitMode?: 'native' | 'shadow' | 'none'

  run: {
    autoResume: boolean              // Resume last run on start (default: true)
    checkpointOnTaskComplete: boolean // Auto-checkpoint on task done (default: true)
    timeBasedCheckpoint: boolean     // Enable time-based checkpoints (default: false)
    timeBasedCheckpointIntervalMinutes: number // Interval (default: 15)
  }

  branches: {
    integration: string              // Integration branch name (default: "nexus/integration")
    agentPrefix: string              // Agent branch prefix (default: "nexus/agent")
  }

  engine: {
    port: number                     // WebSocket port (default: 47800)
    host: string                     // Bind host (default: "127.0.0.1")
  }

  wipLimits: {
    enabled: boolean                 // Enable WIP limits (default: true)
    byPhase: Record<string, number>  // Limits by phase (default: { in_progress: 3 })
    byStatus: Record<string, number> // Limits by status (default: {})
    global?: number                  // Global limit (optional)
  }
}
```

### Default

```json
{
  "version": "1.0.0",
  "run": {
    "autoResume": true,
    "checkpointOnTaskComplete": true,
    "timeBasedCheckpoint": false,
    "timeBasedCheckpointIntervalMinutes": 15
  },
  "branches": {
    "integration": "nexus/integration",
    "agentPrefix": "nexus/agent"
  },
  "engine": {
    "port": 47800,
    "host": "127.0.0.1"
  },
  "wipLimits": {
    "enabled": true,
    "byPhase": { "in_progress": 3 },
    "byStatus": {}
  }
}
```

---

## FleetConfig

**File:** `.nexus/config/fleet.json`

Agent definitions and capabilities.

```typescript
interface FleetConfig {
  agents: AgentDefinition[]
  defaults: {
    workerCommand: string            // Default worker command (default: "claude")
    verifierCommand: string          // Default verifier command (default: "pnpm test")
  }
}

interface AgentDefinition {
  id: string                         // Unique identifier
  name: string                       // Display name
  type: 'planner' | 'worker' | 'verifier' | 'resolver'
  command: string                    // Command to spawn
  args: string[]                     // Command arguments (default: [])
  env?: Record<string, string>       // Environment variables
  capabilities?: string[]            // Agent capabilities
  description?: string               // Human description
}
```

### Default

```json
{
  "agents": [
    {
      "id": "PlanningAgent",
      "name": "Planning Agent",
      "type": "planner",
      "command": "claude",
      "args": [],
      "capabilities": ["planning", "task-creation", "coordination"],
      "description": "Produces and updates the Plan DAG, assigns tasks"
    },
    {
      "id": "CodeWorker",
      "name": "Code Worker",
      "type": "worker",
      "command": "claude",
      "args": [],
      "capabilities": ["coding", "debugging", "testing"],
      "description": "Implements tasks in isolated worktrees"
    },
    {
      "id": "Verifier",
      "name": "Verifier Agent",
      "type": "verifier",
      "command": "pnpm",
      "args": ["test"],
      "capabilities": ["testing", "linting", "verification"],
      "description": "Runs tests and verifies code quality"
    }
  ],
  "defaults": {
    "workerCommand": "claude",
    "verifierCommand": "pnpm test"
  }
}
```

---

## UIConfig

**File:** `.nexus/config/ui.json`

Persisted UI state for restoring layout and preferences across sessions.

```typescript
interface UIConfig {
  // Panel states
  panels: {
    leftCollapsed: boolean           // Default: false
    rightCollapsed: boolean          // Default: false
    timelineExpanded: boolean        // Default: false
  }

  // Layout dimensions
  layout: {
    leftPanelWidth: number           // Default: 250
    rightPanelWidth: number          // Default: 360
    bottomPanelHeight: number        // Default: 150
  }

  // View preferences
  views: {
    centerView: 'map' | 'workspace' | 'file' | 'tasks' | 'knowledge'  // Default: "workspace"
    leftPanelTab: 'files' | 'fleet' | 'health' | 'vcs'                // Default: "fleet"
  }

  // Tasks view state
  tasksView: {
    viewMode: 'table' | 'kanban'                                       // Default: "table"
    sortField: 'title' | 'status' | 'priority' | 'createdAt' | 'assignedTo'  // Default: "createdAt"
    sortDirection: 'asc' | 'desc'                                      // Default: "desc"
  }

  // Selected items (for restoring context)
  selections: {
    agentId: string | null           // Default: null
    channelId: string | null         // Default: null
  }

  // Open files (paths only - content is loaded on demand)
  openFilePaths: string[]            // Default: []
  activeFilePath: string | null      // Default: null

  // Behavior settings
  atAllThreshold: number             // @all confirmation threshold (default: 2)
}
```

### Default

```json
{
  "panels": {
    "leftCollapsed": false,
    "rightCollapsed": false,
    "timelineExpanded": false
  },
  "layout": {
    "leftPanelWidth": 250,
    "rightPanelWidth": 360,
    "bottomPanelHeight": 150
  },
  "views": {
    "centerView": "workspace",
    "leftPanelTab": "fleet"
  },
  "tasksView": {
    "viewMode": "table",
    "sortField": "createdAt",
    "sortDirection": "desc"
  },
  "selections": {
    "agentId": null,
    "channelId": null
  },
  "openFilePaths": [],
  "activeFilePath": null,
  "atAllThreshold": 2
}
```

### Persistence

UI state is automatically persisted when the user makes changes:
- Panel collapse/expand states
- Panel widths
- Active center view
- Left panel tab selection
- Tasks view mode and sorting
- Selected agent and channel

The UI loads persisted state from config on hydration and saves changes with a 1-second debounce.

---

## PolicyConfig

**File:** `.nexus/config/policy.json`

Security policies and access control.

```typescript
interface PolicyConfig {
  secrets: {
    redactPatterns: string[]         // Patterns to redact
    blockCheckpointOnSecret: boolean // Block commits with secrets (default: true)
  }
  agents: Record<string, AgentPolicy>  // Per-agent policies
  defaultAgentPolicy: AgentPolicy      // Default policy
}

interface AgentPolicy {
  allowPaths: string[]               // Allowed file patterns (default: ["**/*"])
  denyPaths: string[]                // Denied file patterns
  allowCommands: string[]            // Allowed commands (default: ["*"])
  denyCommands: string[]             // Denied commands
  network: {
    mode: 'allow' | 'deny' | 'prompt'  // Network policy (default: "prompt")
    allowedHosts?: string[]          // Allowed hosts (if mode is 'allow')
  }
}
```

### Default Redaction Patterns

```json
[
  "AWS_SECRET_ACCESS_KEY",
  "AWS_ACCESS_KEY_ID",
  "GITHUB_TOKEN",
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "BEGIN PRIVATE KEY",
  "BEGIN RSA PRIVATE KEY",
  "password\\s*[:=]\\s*[\"']?[^\"'\\s]+",
  "secret\\s*[:=]\\s*[\"']?[^\"'\\s]+",
  "token\\s*[:=]\\s*[\"']?[^\"'\\s]+",
  "api[_-]?key\\s*[:=]\\s*[\"']?[^\"'\\s]+"
]
```

### Default Agent Policy

```json
{
  "allowPaths": ["**/*"],
  "denyPaths": [".nexus/**", ".env", ".env.*"],
  "allowCommands": ["*"],
  "denyCommands": [],
  "network": {
    "mode": "prompt"
  }
}
```

---

## PlannerConfig

**File:** Part of NexusConfig or separate.

```typescript
interface PlannerConfig {
  defaultType: 'claude-code' | 'codex' | 'opencode'  // Default: "claude-code"
  autoStart: boolean                                  // Auto-spawn on run start (default: false)
}
```

---

## Schema Version

**File:** `.nexus/VERSION`

Contains the schema version string (e.g., `1.0.0`).

Used for:
- Compatibility checking on engine start
- Migration detection
- UI warnings for version mismatch

### Version Comparison

```typescript
interface SchemaVersionStatus {
  stored: string | null      // Version in .nexus/VERSION
  expected: string           // Current schema version
  compatible: boolean        // Major.minor match
  needsMigration: boolean    // Stored < expected
}
```

---

## Validation

All configs are validated using Zod schemas at runtime:

```typescript
import { NexusConfigSchema, FleetConfigSchema } from '@nexus/shared'

const config = NexusConfigSchema.parse(rawConfig)  // Throws on invalid
const isValid = NexusConfigSchema.safeParse(rawConfig).success  // Boolean
```

---

## Source Files

| File | Description |
|------|-------------|
| `packages/shared/src/config/types.ts` | Zod schemas |
| `packages/shared/src/config/defaults.ts` | Default values |
| `apps/engine/src/config/config-manager.ts` | Config loading |
