import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import type { WebSocket } from 'ws';
import type { Engine } from '../engine.js';
import type { WsMessage } from '@nexus/shared';
import { handleConnection } from './websocket.js';
import { registerRestApi } from './handlers/rest-api.js';

export interface ServerOptions {
  port: number;
  host: string;
}

export interface NexusServer {
  start(): Promise<void>;
  stop(): Promise<void>;
  broadcast(message: WsMessage): void;
  address: { host: string; port: number };
  clientCount: number;
}

export async function createServer(
  engine: Engine,
  options: ServerOptions
): Promise<NexusServer> {
  const clients = new Set<WebSocket>();
  let actualPort = options.port;

  const fastify = Fastify({
    logger: false,
  });

  await fastify.register(websocket);

  // Health endpoint
  fastify.get('/health', async () => {
    return engine.getHealthInfo();
  });

  // Register REST API routes
  registerRestApi(fastify, engine);

  // WebSocket endpoint
  fastify.register(async (fastify) => {
    fastify.get('/ws', { websocket: true }, (connection) => {
      const socket = connection.socket as unknown as WebSocket;
      clients.add(socket);
      console.log(`Client connected (total: ${clients.size})`);

      handleConnection(socket, engine, () => {
        clients.delete(socket);
        console.log(`Client disconnected (total: ${clients.size})`);
      });
    });
  });

  return {
    async start() {
      // Handle port 0 for auto-assign
      const portToUse = options.port === 0 ? undefined : options.port;

      await fastify.listen({
        port: portToUse,
        host: options.host,
      });

      const address = fastify.server.address();
      if (typeof address === 'object' && address) {
        actualPort = address.port;
      }
    },

    async stop() {
      // Close all client connections
      for (const client of clients) {
        client.close();
      }
      clients.clear();
      await fastify.close();
    },

    broadcast(message: WsMessage) {
      const data = JSON.stringify(message);
      for (const client of clients) {
        if (client.readyState === 1) {
          // OPEN
          client.send(data);
        }
      }
    },

    get address() {
      return { host: options.host, port: actualPort };
    },

    get clientCount() {
      return clients.size;
    },
  };
}
