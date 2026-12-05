import type { IncomingMessage, ServerResponse } from 'node:http';

function sendText(res: ServerResponse, status: number, text: string, headers: Record<string, string> = {}): void {
  res.writeHead(status, {
    'content-type': 'text/plain; charset=utf-8',
    // Длина в БАЙТАХ, не в символах: «Привет» — 6 символов, но 12 байт в UTF-8.
    'content-length': String(Buffer.byteLength(text)),
    ...headers,
  });
  res.end(text);
}

export async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  // req.url — только путь и query ("/hello?name=Ann"), поэтому нужна база.
  const url = new URL(req.url ?? '/', 'http://localhost');
  const method = req.method ?? 'GET';

  if (url.pathname === '/' || url.pathname === '/hello') {
    if (method !== 'GET') {
      sendText(res, 405, 'Method Not Allowed', { allow: 'GET' });
      return;
    }
    const name = url.pathname === '/hello' ? url.searchParams.get('name')?.trim() : '';
    sendText(res, 200, `Hello, ${name || 'World'}!`);
    return;
  }

  sendText(res, 404, 'Not Found');
}
