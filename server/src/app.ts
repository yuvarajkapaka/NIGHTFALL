import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import { Server } from 'socket.io';
import { MemoryRoomStore } from './rooms/RoomStore';
import { RoomManager, type IO, type RoomManagerOptions } from './rooms/RoomManager';
import { registerHandlers } from './socket/handlers';

export interface AppOptions extends Partial<RoomManagerOptions> {
  /** Directory of the built client to serve (production). */
  clientDir?: string;
}

/** Builds the HTTP + Socket.io server without listening (so tests can use it). */
export function createApp(options: AppOptions = {}) {
  const app = express();
  const http = createServer(app);
  const io: IO = new Server(http, {
    cors: { origin: process.env.CORS_ORIGIN?.split(',') ?? true },
    pingInterval: 10_000,
    pingTimeout: 8_000,
  });
  const rooms = new RoomManager(io, new MemoryRoomStore(), options);
  registerHandlers(io, rooms);

  app.get('/health', async (_req, res) => {
    res.json({ ok: true, rooms: await rooms.roomCount(), uptime: Math.round(process.uptime()) });
  });

  if (options.clientDir && existsSync(options.clientDir)) {
    const dir = options.clientDir;
    app.use(express.static(dir, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => res.sendFile(path.join(dir, 'index.html')));
  }

  return { app, http, io, rooms };
}
