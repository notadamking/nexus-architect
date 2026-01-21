# Primary Workflow Manual Testing Plan

This document provides step-by-step manual tests to verify the agent-facing CLI and planner-driven workflow functionality.

## Prerequisites

1. Build the project:
   ```bash
   pnpm build
   ```

2. Ensure no engine is running:
   ```bash
   pkill -f "nexus engine" || true
   ```

---

## Test 1: Terminal Input via CLI

**Goal:** Verify that the planner/human can send input to an agent's terminal.

### Steps

1. Start the engine in one terminal:
   ```bash
   pnpm nexus engine
   ```

2. In a second terminal, spawn an agent:
   ```bash
   nexus ctl agent spawn -t claude-code --id test-agent-1
   ```

3. Wait for the agent to initialize (2-3 seconds), then verify it's running:
   ```bash
   nexus ctl agent list
   ```

   **Expected:** Agent `test-agent-1` appears with status `running`

4. Send a command to the agent's terminal:
   ```bash
   nexus ctl agent input test-agent-1 -m "echo 'Hello from CLI'"
   ```

   **Expected:** Output shows `Input sent to agent: test-agent-1`

5. Send input without submitting (no newline):
   ```bash
   nexus ctl agent input test-agent-1 -m "partial text" --no-newline
   ```

   **Expected:** Output shows `Input sent to agent: test-agent-1`

6. Test error handling - send to non-existent agent:
   ```bash
   nexus ctl agent input nonexistent-agent -m "test"
   ```

   **Expected:** Error message `Agent nonexistent-agent not found`

7. Terminate the test agent:
   ```bash
   nexus ctl agent terminate test-agent-1
   ```

---

## Test 2: Channel Messaging

**Goal:** Verify that messages can be sent to named channels.

### Steps

1. Ensure engine is still running from Test 1.

2. Send a message to the `#blockers` channel:
   ```bash
   nexus ctl message send -c "Blocking issue: API endpoint not responding" --to "#blockers"
   ```

   **Expected:** Output shows `Message sent` with a message ID

3. Send a message to the `#integration` channel:
   ```bash
   nexus ctl message send -c "Integration ready for T-104" --to "#integration"
   ```

   **Expected:** Output shows `Message sent` with a message ID

4. Send a message to the `#status` channel:
   ```bash
   nexus ctl message send -c "Phase 1 complete, moving to Phase 2" --to "#status"
   ```

   **Expected:** Output shows `Message sent` with a message ID

5. List messages and verify channels appear:
   ```bash
   nexus ctl message list
   ```

   **Expected:** Messages show channel targets like `→ #blockers`, `→ #integration`, `→ #status`

6. List messages in JSON format for machine parsing:
   ```bash
   nexus ctl message list --json
   ```

   **Expected:** JSON output includes `"kind": "channel"` and `"channel": "blockers"` etc.

7. Verify chat.md shows channel formatting:
   ```bash
   cat .nexus/views/chat.md
   ```

   **Expected:** Messages show ` → #blockers`, ` → #integration`, etc.

---

## Test 3: Direct Agent Messaging

**Goal:** Verify direct messaging to specific agents still works.

### Steps

1. Spawn two test agents:
   ```bash
   nexus ctl agent spawn -t claude-code --id worker-1
   nexus ctl agent spawn -t claude-code --id worker-2
   ```

2. Send a direct message to worker-1:
   ```bash
   nexus ctl message send -c "Focus on the database layer first" --to agent:worker-1
   ```

   **Expected:** Message sent successfully

3. Send using just the agent ID (shorthand):
   ```bash
   nexus ctl message send -c "Coordinate with worker-1 on API" --to worker-2
   ```

   **Expected:** Message sent successfully

4. Broadcast to all agents:
   ```bash
   nexus ctl message send -c "Stand by for integration" --to all
   ```

   **Expected:** Message sent successfully

5. Message to human:
   ```bash
   nexus ctl message send -c "Need clarification on requirements" --to human
   ```

   **Expected:** Message sent successfully

6. Verify all message types in the list:
   ```bash
   nexus ctl message list
   ```

   **Expected:** Shows various target types: `→ @worker-1`, `→ @worker-2`, `→ @all`, etc.

7. Clean up:
   ```bash
   nexus ctl agent terminate worker-1
   nexus ctl agent terminate worker-2
   ```

---

## Test 4: Planner-Driven Workflow (Full E2E)

**Goal:** Simulate the complete planner-driven workflow using CLI commands.

### Steps

1. Ensure engine is running with a fresh state:
   ```bash
   # Stop engine if running, clear state, restart
   pkill -f "nexus engine" || true
   rm -rf .nexus/runs/* .nexus/views/*
   pnpm nexus engine &
   sleep 3
   ```

2. Create tasks (as planner would):
   ```bash
   nexus ctl task create -t "Implement user authentication API" -d "Add login/logout endpoints"
   nexus ctl task create -t "Create login UI component" -d "React component for login form"
   nexus ctl task create -t "Write authentication tests" -d "Unit and integration tests"
   ```

   **Expected:** Each command returns a task ID (e.g., `T-xxx`)

3. List tasks to get IDs:
   ```bash
   nexus ctl task list --json
   ```

   **Expected:** JSON with 3 tasks in `proposed` status

4. Spawn worker agents:
   ```bash
   nexus ctl agent spawn -t claude-code --id backend-worker
   nexus ctl agent spawn -t claude-code --id frontend-worker
   nexus ctl agent spawn -t claude-code --id test-worker
   ```

5. Assign tasks to agents (replace `T-xxx` with actual IDs from step 3):
   ```bash
   nexus ctl task assign T-001 backend-worker
   nexus ctl task assign T-002 frontend-worker
   nexus ctl task assign T-003 test-worker
   ```

   **Expected:** Each assignment succeeds

6. Send guidance to workers via terminal input:
   ```bash
   nexus ctl agent input backend-worker -m "Start with the login endpoint, use JWT tokens"
   nexus ctl agent input frontend-worker -m "Use React Hook Form for validation"
   nexus ctl agent input test-worker -m "Wait for backend implementation before writing integration tests"
   ```

7. Coordinate via channels:
   ```bash
   nexus ctl message send -c "Backend: Expose /api/auth/login endpoint when ready" --to "#integration"
   nexus ctl message send -c "All workers: Sync point at 50% completion" --to "#status"
   ```

8. Update task status (simulating worker progress):
   ```bash
   nexus ctl task update T-001 -s in_progress
   ```

9. Check overall status:
   ```bash
   nexus ctl status
   ```

   **Expected:** Shows 3 agents running, 3 tasks with statuses

10. Clean up:
    ```bash
    nexus ctl agent terminate backend-worker
    nexus ctl agent terminate frontend-worker
    nexus ctl agent terminate test-worker
    ```

---

## Test 5: Error Handling and Edge Cases

**Goal:** Verify proper error handling.

### Steps

1. Test terminal input to terminated agent:
   ```bash
   nexus ctl agent input nonexistent -m "test"
   ```

   **Expected:** Error `Agent nonexistent not found`

2. Test invalid channel format (should still work, just a string):
   ```bash
   nexus ctl message send -c "test" --to "#"
   ```

   **Expected:** Message sent (empty channel name is valid, though unusual)

3. Test message without target (defaults to all):
   ```bash
   nexus ctl message send -c "Broadcast message"
   ```

   **Expected:** Message sent to all

4. Test with engine not running:
   ```bash
   pkill -f "nexus engine" || true
   sleep 1
   nexus ctl agent input test -m "hello"
   ```

   **Expected:** Error about connection refused

---

## Verification Checklist

After completing all tests, verify:

- [ ] `nexus ctl agent input` sends commands to agent terminals
- [ ] `nexus ctl agent input --no-newline` sends without submitting
- [ ] `nexus ctl message send --to "#channel"` creates channel messages
- [ ] Channel messages appear correctly in `chat.md`
- [ ] Channel messages appear in `nexus ctl message list` output
- [ ] JSON output includes channel kind and name
- [ ] Error handling works for missing agents
- [ ] Full planner workflow can be executed via CLI

---

## Notes

- The `nexus ctl agent input` command uses `\r` (carriage return) to submit commands, matching terminal behavior
- Channel names are stored without the `#` prefix internally
- All messaging targets are backwards compatible with existing `agent:`, `all`, and `human` formats
