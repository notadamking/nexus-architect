# Fix Message Sending to Agent Terminals

## Problem Statement

Messages sent from the Chat Panel should be delivered to agent terminals (Claude Code, etc.) and submitted as input. Currently, messages appear to be received but may not be properly submitted.

## Current Observation (from screenshot)

- Terminal shows: `> test` - message WAS echoed
- Claude Code shows: `+ Simmering...` then `>> accept edits on`
- This suggests the message WAS received and Claude Code IS responding

## Investigation Status

### What We Know

1. Messages are being sent via WebSocket with `type: 'pty:input'`
2. Server receives and writes to PTY via `agent.pty.write(data)`
3. Data includes message + `\r` (carriage return)
4. The message characters ARE appearing in the terminal

### Attempts Made

#### Attempt 1: Use `\r` (carriage return)

- **What**: Send message + `\r` (ASCII 13, what xterm.js sends for Enter)
- **Result**: Characters appear, but unclear if submitted
- **Code**: `data: terminalMessage + '\r'`

#### Attempt 2: Use `\n` (line feed)

- **What**: Send message + `\n` (ASCII 10, Unix line ending)
- **Result**: Added newline but didn't submit
- **Code**: `data: terminalMessage + '\n'`

#### Attempt 3: Back to `\r`

- **What**: Reverted to `\r` since that's what terminals actually send
- **Result**: Screenshot shows message received, Claude Code responding
- **Code**: `data: terminalMessage + '\r'`

#### Attempt 4: Separate message and Enter with delay ✅ SUCCESS

- **What**: Send message text first, then send `\r` separately after 50ms delay
- **Rationale**: Mimics how a user types - characters first, then press Enter
- **Code**:

  ```javascript
  // Step 1: Send message text
  ws.send(
    JSON.stringify({ type: "pty:input", agentId, data: terminalMessage }),
  );

  // Step 2: Send Enter after 50ms delay
  setTimeout(() => {
    ws.send(JSON.stringify({ type: "pty:input", agentId, data: "\r" }));
  }, 50);
  ```

- **Result**: ✅ WORKING! Tested on 2026-01-20
  - Message "hello this is a test message" was sent from chat panel
  - Terminal received and displayed the message (highlighted in yellow)
  - Claude Code responded: "Hello! Test received. Everything is working."
  - Chat panel showed the sent message correctly

## Root Cause Analysis

The issue was that sending the entire message + `\r` all at once in a single PTY write wasn't being processed correctly by Claude Code's input handling. Claude Code (and likely other interactive CLIs that use readline or similar libraries) process input differently when it arrives as a single burst vs character-by-character.

**The fix**: Split the input into two separate PTY writes with a small delay:

1. First write: the message text
2. Second write (after 50ms): the carriage return `\r`

This mimics how a user actually types - characters come first with some time between them, then Enter is pressed.

---

## Next Steps to Try

### Step 1: Verify the actual bytes being sent

Add hex logging to see exactly what bytes are being written to PTY.

### Step 2: Compare with direct terminal input

When typing directly in AgentTerminal, what does xterm.js send? Log and compare.

### Step 3: Try `\r\n` (CRLF)

Some terminals expect both carriage return AND line feed.

### Step 4: Check if Claude Code needs special handling

Claude Code may be in a special input mode (raw mode) that processes input differently.

### Step 5: Add delay between message and Enter

Some CLIs need a small delay to process input before receiving Enter.

---

## Debug Logging Added

- Client: `[ChatPanel] Sending pty:input:`
- Server: `[PTY Input] Agent...: X chars, hasReturn: true`

## Current Code Location

- Client send: `apps/ui/src/components/layout/RightSidebar.tsx` lines 205-215
- Server receive: `apps/engine/src/agents/agent-manager.ts` lines 259-282
