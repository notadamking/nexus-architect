import { useCallback, useRef } from 'react';
import { useStore } from '../store';
import type { WsMessage, ConnectionAckMessage, EventBroadcast, HydrationResponse } from '@nexus/shared';

const ENGINE_URL = import.meta.env.VITE_ENGINE_URL || 'ws://127.0.0.1:47800/ws';

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const setConnectionState = useStore((s) => s.setConnectionState);
  const setClientId = useStore((s) => s.setClientId);
  const setRunId = useStore((s) => s.setRunId);
  const setConnectionError = useStore((s) => s.setConnectionError);
  const setWebSocket = useStore((s) => s.setWebSocket);
  const setViews = useStore((s) => s.setViews);
  const setHydrated = useStore((s) => s.setHydrated);
  const setConfig = useStore((s) => s.setConfig);
  const processEvent = useStore((s) => s.processEvent);
  const addTimelineEvent = useStore((s) => s.addTimelineEvent);

  // Define handleMessage first so it can be used in connect
  const handleMessage = useCallback(
    (message: WsMessage) => {
      switch (message.type) {
        case 'connection:ack': {
          const ack = message as ConnectionAckMessage;
          setClientId(ack.clientId);
          setRunId(ack.runId);
          break;
        }

        case 'hydrate:response': {
          const response = message as HydrationResponse;
          console.log('Hydration response received:', response.lastSeq);
          // Set config first so it's available when setViews applies UI state
          if (response.config) {
            setConfig(response.config);
          }
          setViews(response.views, response.lastSeq, response.schemaVersion);
          setHydrated(true);
          break;
        }

        case 'event:broadcast': {
          const broadcast = message as EventBroadcast;
          processEvent(broadcast.event);
          addTimelineEvent(broadcast.event);
          break;
        }

        case 'error':
          console.error('Server error:', message);
          break;

        case 'pong':
          // Heartbeat response, ignore
          break;

        default:
          // Handle other message types as needed
          break;
      }
    },
    [setClientId, setRunId, setViews, setHydrated, setConfig, processEvent, addTimelineEvent]
  );

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    setConnectionState('connecting');
    setConnectionError(null);

    try {
      const ws = new WebSocket(ENGINE_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('WebSocket connected');
        // Set WebSocket first so it's available when connection state triggers hydration
        setWebSocket(ws);
        setConnectionState('connected');
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = null;
        }
      };

      ws.onclose = () => {
        console.log('WebSocket disconnected');
        setConnectionState('disconnected');
        setWebSocket(null);
        wsRef.current = null;

        // Auto-reconnect after 3 seconds
        reconnectTimeoutRef.current = setTimeout(() => {
          console.log('Attempting to reconnect...');
          connect();
        }, 3000);
      };

      ws.onerror = (event) => {
        console.error('WebSocket error:', event);
        setConnectionError('Connection error');
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          handleMessage(message as WsMessage);
        } catch (error) {
          console.error('Failed to parse message:', error);
        }
      };
    } catch (error) {
      console.error('Failed to create WebSocket:', error);
      setConnectionError(String(error));
    }
  }, [setConnectionState, setConnectionError, setWebSocket, handleMessage]);

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setWebSocket(null);
    setConnectionState('disconnected');
  }, [setConnectionState, setWebSocket]);

  const send = useCallback((message: WsMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
    } else {
      console.warn('WebSocket not connected');
    }
  }, []);

  return {
    connect,
    disconnect,
    send,
    isConnected: wsRef.current?.readyState === WebSocket.OPEN,
  };
}
