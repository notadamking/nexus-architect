# Debug: Health Panel Shows "Engine Offline" When Engine is Running

## Problem Statement

The System Health panel in the left sidebar shows "Engine Offline" even though the engine is running and responding to health checks.

Reproduction steps:
1. Start the engine (confirmed running at localhost:47800)
2. Open the UI
3. Click the Health tab in the left sidebar
4. Panel shows "Engine Offline" instead of health metrics

## Expected Behavior

The health panel should display:
- Status: "Healthy"
- Version, uptime, run ID, events, clients, agents metrics

## Actual Behavior

Panel displays "Engine Offline" with message "Unable to connect to the Nexus engine"

## Environment

- Date: 2026-01-21
- Relevant files: apps/ui/src/components/layout/LeftPanel.tsx
- Browser/Runtime: Chrome (via UI dev server)

## Key Context

### Confirmed Working

```bash
$ curl -s http://127.0.0.1:47800/health
{"status":"healthy","version":"0.1.0","uptime":265113,"runId":"run_2026-01-21_134637","lastSeq":160,"connectedClients":2,"gitMode":"native"}
```

### Relevant Code

```typescript
// File: apps/ui/src/components/layout/LeftPanel.tsx (lines 551-571)
useEffect(() => {
  // Derive health URL from the same base as WebSocket
  const wsUrl = import.meta.env.VITE_ENGINE_URL || "ws://127.0.0.1:47800/ws";
  const healthUrl = wsUrl
    .replace(/^ws/, "http")
    .replace(/\/ws$/, "/health");

  const fetchHealth = async () => {
    try {
      const response = await fetch(healthUrl);
      const data = await response.json();
      setHealth(data);
    } catch {
      setHealth(null);
    } finally {
      setIsLoading(false);
    }
  };

  fetchHealth();
  const interval = setInterval(fetchHealth, 5000);
  return () => clearInterval(interval);
}, []);
```

### Data Flow

1. Component mounts, useEffect runs
2. Constructs health URL from VITE_ENGINE_URL or default
3. Fetches from health endpoint
4. On success: setHealth(data)
5. On failure: setHealth(null) -> shows "Engine Offline"

## Root Cause Hypotheses

1. **CORS blocking the request** - Browser may block cross-origin fetch even on localhost
2. **URL construction issue** - The regex replacement may not work correctly
3. **Fetch failing silently** - Error is caught but we don't know what error
4. **Component not mounting/rendering** - Effect may not be running

---

## Attempt Log

### Attempt 1: Investigate in browser

**Hypothesis**: Need to see actual browser console errors to understand what's failing
**Testing Method**: Use Claude in Chrome to check console and network tab
**Result**: Found network requests returning 503 status
**Observations**:
- curl to http://127.0.0.1:47800/health returns 200 OK with valid JSON
- Browser fetch returns "Failed to fetch" TypeError
- This is classic CORS behavior

---

### Attempt 2: Test CORS preflight

**Hypothesis**: CORS preflight (OPTIONS) request is failing
**Testing Method**: curl with OPTIONS method and Origin header
**Result**: OPTIONS request returns 404 - server doesn't handle CORS preflight
**Observations**: Server has no CORS support for /health endpoint

---

### Attempt 3: Add Vite proxy for /health endpoint

**Hypothesis**: Using Vite's proxy will avoid CORS by making request to same origin
**Changes Made**:
- vite.config.ts: Added `/health` proxy rule pointing to engine server
- LeftPanel.tsx: Changed fetch URL from derived WebSocket URL to simple `/health`

**Testing Method**: Restart engine, refresh browser, check health panel
**Result**: ✅ Success
**Observations**: Health panel now shows all metrics correctly

---

## Solution

**Root Cause**: The browser was making a cross-origin request from `localhost:5173` (UI dev server) to `127.0.0.1:47800` (engine). The engine server doesn't send CORS headers, so the browser blocked the request. The network tab showed 503 but the actual error was a CORS TypeError.

**Fix**:
1. Added `/health` to Vite's proxy configuration in `vite.config.ts`
2. Changed the fetch in `LeftPanel.tsx` to use relative path `/health` instead of absolute URL

This makes the browser request go to `localhost:5173/health`, which Vite proxies to `127.0.0.1:47800/health`, avoiding CORS entirely.

**Files Changed**:
- `apps/ui/vite.config.ts` - Added proxy rule for `/health`
- `apps/ui/src/components/layout/LeftPanel.tsx` - Updated fetch URL to use proxy
