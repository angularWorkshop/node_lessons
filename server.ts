import { createServer } from 'node:http';
import { createApp } from './src/app.ts';

const port = Number(process.env.PORT ?? 3000);
const app = createApp();

const server = createServer((req, res) => {
  res.on('finish', () => console.log(`${req.method} ${req.url} → ${res.statusCode}`));
  void app(req, res);
});

server.listen(port, () => {
  console.log(`Сервер слушает http://localhost:${port}`);
  console.log(`Попробуйте: curl -i http://localhost:${port}/rooms/42/bookings/7?view=full`);
});
