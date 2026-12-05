import type { IncomingMessage, ServerResponse } from 'node:http';
import { Router, sendJson } from './router.ts';

/** Демо-маршруты, чтобы пощупать роутер в превью. Тесты проверяют сам Router. */
export function createApp(): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  const router = new Router();

  router.get('/health', (_req, res) => sendJson(res, 200, { status: 'ok' }));
  router.get('/rooms/:id', (_req, res, { params }) => sendJson(res, 200, { route: 'room', params }));
  router.get('/rooms/stats', (_req, res) => sendJson(res, 200, { route: 'stats' }));
  router.get('/rooms/:roomId/bookings/:bookingId', (_req, res, { params, query }) =>
    sendJson(res, 200, { route: 'booking', params, query: Object.fromEntries(query) }),
  );
  router.delete('/rooms/:id', (_req, res) => {
    res.writeHead(204).end();
  });

  return (req, res) => router.handle(req, res);
}
