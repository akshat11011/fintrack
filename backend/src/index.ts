import http from 'http';
import { env } from './config/env';
import { connectDB } from './config/db';
import { createApp } from './app';
import { initSocket } from './socket';

async function main() {
  await connectDB();

  const app = createApp();
  const server = http.createServer(app);
  initSocket(server); // Socket.io shares the same port as the REST API

  // 0.0.0.0 so a phone on the same Wi-Fi can reach the API at http://<your-PC-IP>:PORT
  server.listen(env.port, '0.0.0.0', () => {
    console.log(`[api] listening on http://localhost:${env.port}`);
  });
}

main().catch((err) => {
  console.error('[api] failed to start', err);
  process.exit(1);
});
