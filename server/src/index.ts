import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3001);

const { http, rooms } = createApp({
  // Bots (?dev=1) are on by default so the deployed demo can be tried solo.
  allowDev: process.env.DISABLE_DEV !== 'true',
  clientDir: path.resolve(here, '../../client/dist'),
});

http.listen(PORT, () => {
  console.log(`🌙 NIGHTFALL server listening on http://localhost:${PORT}`);
});

const shutdown = () => {
  rooms.dispose();
  http.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
