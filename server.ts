import { createServer } from 'node:http';
import { createApp } from './src/app.ts';
import { RoomStore } from './src/rooms.ts';

const port = Number(process.env.PORT ?? 3000);

// Seed для превью. Тесты создают свой пустой RoomStore и от этих данных не зависят.
const store = new RoomStore();
store.create({ name: 'Альфа', capacity: 4, equipment: ['tv'] });
store.create({ name: 'Бета', capacity: 8, equipment: ['projector', 'whiteboard'] });
store.create({ name: 'Гамма', capacity: 12, equipment: [] });

const app = createApp({ store });

createServer((req, res) => {
  res.on('finish', () => console.log(`${req.method} ${req.url} → ${res.statusCode}`));
  void app(req, res);
}).listen(port, () => {
  console.log(`API комнат: http://localhost:${port}/rooms`);
  console.log(
    `Создать: curl -i -X POST http://localhost:${port}/rooms -H 'content-type: application/json' -d '{"name":"Дельта","capacity":6}'`,
  );
});
