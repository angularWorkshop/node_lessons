# Логирование через pino

## Что здесь важно понять
- В Fastify встроен логгер **pino**. Он пишет каждую запись одной JSON-строкой: `{"level":30,"time":…,"reqId":"req-1","msg":"room created","roomId":1}`. Такие строки легко фильтровать и отправлять в системы сбора логов. `console.log("создал комнату " + id)` так разобрать не получится.
- Включается логгер опцией `Fastify({ logger })`: `true`, объект `{ level, stream }` или `false`. Наша фабрика принимает `logger` снаружи. В превью логи включены, в тестах выключены или пишутся в свой поток, чтобы тест мог их прочитать.
- Уровни по возрастанию: `trace` 10, `debug` 20, `info` 30, `warn` 40, `error` 50, `fatal` 60. С `level: 'warn'` строки `info` даже не формируются, так что выключенный уровень почти ничего не стоит.
- `app.log` — логгер приложения, `request.log` — его **дочерний** логгер. В каждой строке `request.log` уже есть `reqId` запроса, поэтому по одному id видны все записи о запросе: входящий запрос, создание комнаты, ошибка, завершение.
- Данные передаются первым аргументом-объектом, текст — вторым: `request.log.info({ roomId }, 'room created')`. Ошибку кладут в поле `err`: pino сам разложит её на `type`, `message` и `stack`.
- Строки `incoming request` и `request completed` (с `responseTime`) Fastify пишет сам.

## Небольшой пример
```ts
const app = Fastify({ logger: options.logger ?? false });

app.post('/rooms', async (request, reply) => {
  // …
  request.log.info({ roomId: room.id }, 'room created');
  return reply.code(201).send(room);
});
```

## Почему это полезно
В проде логи — главный способ понять, что произошло ночью. Пользователь пишет: «бронь не создалась». По его запросу ты находишь `reqId` и видишь все записи этого запроса, а не тысячи перемешанных строк из параллельных запросов.

`console.log` синхронно пишет в stdout и не знает ни уровня, ни запроса. pino пишет асинхронно, и уровень с запросом есть в каждой строке.

## Практика
В `src/app.ts` передай `options.logger` в Fastify и залогируй создание и удаление комнаты через `request.log`. В `src/errors.ts` замени `console.error` на `request.log.error({ err }, 'unhandled error')`. Запусти `npm run dev`, создай комнату через `curl` и посмотри на строки в терминале.

## Что должно быть в коде
- [ ] `Fastify({ logger: options.logger ?? false, … })`
- [ ] `request.log.info({ roomId }, 'room created')` и `'room deleted'`
- [ ] `request.log.error({ err }, 'unhandled error')` в обработчике ошибок, ни одного `console.*` в `src/`

## Правила поведения
- [ ] с `logger: { level: 'info', stream }` на запрос появляются `incoming request` и `request completed`
- [ ] `POST /rooms` пишет `info` `room created` с `roomId` и тем же `reqId`, что у `incoming request`
- [ ] `DELETE /rooms/1` пишет `info` `room deleted` с `roomId: 1`
- [ ] с `level: 'warn'` нет ни одной строки ниже уровня 40
- [ ] неожиданная ошибка: строка уровня `error` с `err.message` и `reqId`, клиенту — `500` и `{ error: { code: 'INTERNAL', message: 'Internal Server Error' } }`, `console.error` не вызывается

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 9 «Переезд на Fastify», упражнение 3. Ветки: `lesson-topic-09-exercise-03-logger` (старт), `answer-topic-09-exercise-03-logger` (решение).
