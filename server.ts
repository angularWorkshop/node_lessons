import { createServer } from 'node:http';
import { handler } from './src/app.ts';

// Живой сервер для превью и ручных запросов. Тесты его не запускают — они зовут handler напрямую.
const port = Number(process.env.PORT ?? 3000);

const server = createServer((req, res) => {
  const started = Date.now();
  res.on('finish', () => console.log(`${req.method} ${req.url} → ${res.statusCode} (${Date.now() - started} ms)`));
  handler(req, res).catch((err) => {
    console.error(err);
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Internal Server Error');
  });
});

server.listen(port, () => {
  console.log(`Сервер слушает http://localhost:${port}`);
  console.log(`Попробуйте: curl -i "http://localhost:${port}/hello?name=Аня"`);
});
