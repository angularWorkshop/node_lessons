import { buildApp } from './src/app.ts';
import { RoomStore } from './src/rooms.ts';

// Seed для превью. Тесты создают свой пустой RoomStore и от этих данных не зависят.
const store = new RoomStore();
store.create({ name: 'Альфа', capacity: 4, equipment: ['tv'] });
store.create({ name: 'Бета', capacity: 8, equipment: ['projector', 'whiteboard'] });
store.create({ name: 'Гамма', capacity: 12, equipment: [] });

const app = buildApp({ store });
const port = Number(process.env.PORT ?? 3000);

try {
  await app.listen({ port, host: '0.0.0.0' });
  console.log(`API комнат: http://localhost:${port}/rooms`);
  console.log(
    `Создать: curl -i -X POST http://localhost:${port}/rooms -H 'content-type: application/json' -d '{"name":"Дельта","capacity":6}'`,
  );
} catch (err) {
  console.error(err);
  process.exit(1);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    process.exit(0);
  });
}
