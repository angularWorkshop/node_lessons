# CRUD комнат на Fastify

## Что здесь важно понять
- Fastify — это то, что ты писал руками в S2, только готовое: роутер (`find-my-way`), разбор JSON-тела, сериализация ответа, обработчик ошибок. Доменный код (`RoomStore`, `validateRoomInput`, `parseListQuery`, `IdempotencyStore`) переезжает без изменений.
- Маршрут — `app.get(path, handler)`, `app.post(…)` и так далее. Параметры пути лежат в `request.params`, тело — в `request.body`, заголовки — в `request.headers`.
- Из `async`-обработчика можно просто вернуть объект: Fastify сам поставит `200`, `content-type: application/json` и `Content-Length`. Нужен другой статус или заголовок — используй `reply.code(201).header('location', …).send(room)` и верни результат `send`.
- JSON-тело Fastify разбирает сам. Чужой `Content-Type` даёт `415`, тело больше 1 МБ — `413`, битый JSON — `400`. `readJson` из S2 больше не нужен.
- `throw` внутри обработчика попадает в `app.setErrorHandler`. Там уже лежит временный обработчик (`src/errors.ts`): он держит формат `{ error: { code, message, details } }` из S2. В теме 13 мы его доделаем.
- `buildApp()` — фабрика без `listen()`. Тесты зовут `app.inject()`: запрос проходит весь путь Fastify, но без сети и без порта.

## Небольшой пример
```ts
app.get<{ Params: { id: string } }>('/rooms/:id', async (request) => {
  const id = parseId(request.params.id);
  const room = store.get(id);
  if (!room) throw notFound(id);
  return room; // 200 + JSON
});

app.delete<{ Params: { id: string } }>('/rooms/:id', async (request, reply) => {
  // …
  return reply.code(204).send();
});
```
Generic `<{ Params: … }>` подсказывает TypeScript, что лежит в `request.params`.

## Почему это полезно
Код стал короче, а контракт API не поменялся: те же статусы, `Location`, формат ошибок, конверт списка. Именно так переезжают на фреймворк в реальных проектах. Сначала переносишь поведение и закрепляешь его тестами, потом пользуешься возможностями нового инструмента. `inject()` из Fastify — тот же `light-my-request`, которым мы тестировали S2.

## Практика
В `src/app.ts` уже переехал `GET /rooms`. Перенеси остальные маршруты из S2: `GET /rooms/:id`, `POST /rooms` (с `Location` и `Idempotency-Key`), `PUT`, `PATCH` и `DELETE /rooms/:id`. Запусти `npm run dev` и попробуй `curl -i localhost:3000/rooms/1`.

## Что должно быть в коде
- [ ] пять маршрутов в `buildApp`, тела обработчиков почти как в S2
- [ ] `reply.code(…)` и `reply.header(s)(…)` вместо `sendJson`, `throw` для ошибок

## Правила поведения
- [ ] `GET /rooms?minCapacity=5` — конверт `{ items, total, limit, offset }`
- [ ] `GET /rooms/2` — `200` и JSON комнаты, `GET /rooms/99` — `404 NOT_FOUND`, `GET /rooms/abc` — `400 VALIDATION`
- [ ] `POST /rooms` — `201`, `Location: /rooms/3`, комната с `equipment: []`
- [ ] ошибки в теле — `400 VALIDATION`, в `details` все поля с ошибками
- [ ] занятое имя (без учёта регистра) — `409 CONFLICT`
- [ ] тело не в JSON — `415`, ответ в формате `{ error }`
- [ ] повтор `POST` с тем же `Idempotency-Key` — тот же ответ и `idempotency-replayed: true`, новая комната не создаётся
- [ ] `PATCH` меняет только переданные поля, `PUT` заменяет целиком, `PUT` несуществующей — `404`
- [ ] `DELETE` — `204` без тела, затем `GET` и повторный `DELETE` дают `404`
- [ ] `buildApp()` не слушает порт, каждый вызов — новое приложение с пустым хранилищем

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 9 «Переезд на Fastify», упражнение 1. Ветки: `lesson-topic-09-exercise-01-rooms-on-fastify` (старт), `answer-topic-09-exercise-01-rooms-on-fastify` (решение).
