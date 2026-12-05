import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * Обработчик всех HTTP-запросов приложения.
 * server.ts передаёт его в http.createServer(), тесты вызывают напрямую через light-my-request.
 *
 * TODO: сейчас на любой запрос — «Hello, World!» без заголовков. Реализуйте (подробно — README.md):
 *
 * GET /                 → 200, text/plain; charset=utf-8, "Hello, World!"
 * GET /hello?name=Ann   → 200, "Hello, Ann!"; имени нет, пустое или из пробелов → "Hello, World!"
 * другой метод на / и /hello → 405, заголовок Allow: GET, тело "Method Not Allowed"
 * всё остальное         → 404, text/plain; charset=utf-8, "Not Found"
 *
 * Подсказки:
 * - new URL(req.url, 'http://localhost') разберёт путь и query (url.pathname, url.searchParams);
 * - Content-Length — длина в БАЙТАХ: Buffer.byteLength(text).
 */
export async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  void req;
  res.end('Hello, World!');
}
