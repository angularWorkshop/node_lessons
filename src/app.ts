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

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': String(Buffer.byteLength(body)),
  });
  res.end(body);
}

/** Читает тело запроса целиком как строку UTF-8. Тело приходит потоком чанков. */
async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

/** Повторяющиеся ключи (?tag=a&tag=b) превращаются в массив. */
function queryToObject(params: URLSearchParams): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = {};
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    result[key] = values.length === 1 ? values[0]! : values;
  }
  return result;
}

export async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  // req.url — только путь и query ("/hello?name=Ann"), поэтому нужна база.
  const url = new URL(req.url ?? '/', 'http://localhost');
  const method = req.method ?? 'GET';

  if (url.pathname === '/echo') {
    const body = await readBody(req);
    sendJson(res, 200, {
      method,
      path: url.pathname,
      query: queryToObject(url.searchParams),
      headers: req.headers,
      body,
    });
    return;
  }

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
