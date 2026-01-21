import { useCallback } from "react";
import { useStore } from "../store";
import type { HydrationRequest, WsMessage } from "@nexus/shared";
import { generateId } from "@nexus/shared";

export function useHydration() {
  const ws = useStore((s) => s._ws);

  const hydrate = useCallback(() => {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      console.warn("Cannot hydrate: WebSocket not connected");
      return;
    }

    const requestId = generateId("hydrate");

    const request: HydrationRequest = {
      type: "hydrate:request",
      requestId,
    };

    console.log("Sending hydration request:", requestId);
    ws.send(JSON.stringify(request));
  }, [ws]);

  return { hydrate };
}
