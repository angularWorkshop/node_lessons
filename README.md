# Request-id сквозь логи

## Что здесь важно понять
- Лог боевого сервиса читают не глазами, а запросами в системе логов (Loki, ELK, CloudWatch): «покажи все строки с `requestId = X`», «посчитай 5xx по `url`». Поэтому каждая строка — JSON, а данные лежат в **полях**, а не внутри текста `msg`. pino, встроенный в Fastify, так и пишет.
- Request-id связывает все строки одного запроса. В S3 ты уже принимал `X-Request-Id` и возвращал его в ответе. Теперь он должен попасть в **каждую** строку лога этого запроса, включая строки из кода бронирований и обработчика ошибок.
- `request.log` — дочерний логгер (child logger), в который Fastify уже добавил id запроса. Всё, что пишется через него, получает это поле автоматически. `app.log` — общий логгер приложения, в нём id нет. Отсюда правило: в обработчиках и сервисах пиши в `request.log`, а в сервис передавай логгер параметром.
- `log.child({ roomId })` добавляет свои поля поверх: все строки операции бронирования несут и `requestId`, и `roomId`.
- Имя поля задаёт `LogController` (новое API Fastify 5): `new LogController({ requestIdLogLabel: 'requestId', disableRequestLogging: true })`. Стандартные строки «incoming request» и «request completed» отключаем и пишем одну свою в хуке `onResponse`, с нужными полями.
- 5xx пиши уровнем `error`: на него кого-то разбудят. Ошибки клиента 4xx пиши уровнем `info`, иначе алерт будет срабатывать на каждую опечатку в форме.

## Небольшой пример
```ts
app.post('/bookings', async (request) => {
  const log = request.log.child({ roomId: request.body.roomId });
  // ...
  log.info({ bookingId: booking.id }, 'booking created');
  // {"level":30,"requestId":"req-3","roomId":2,"bookingId":7,"msg":"booking created"}
});
```

## Почему это полезно
Пользователь пишет в поддержку: «бронь не создалась, вот код ошибки из ответа». Поддержка берёт `X-Request-Id` из ответа и одним запросом находит все строки: какой маршрут, какая комната, с какой бронью было пересечение, сколько занял запрос. При сотне параллельных запросов без request-id строки разных пользователей перемешаны, и не понять, какая строка к какому запросу относится.

## Практика
Код продолжает прошлое упражнение: `genReqId` и заголовок `X-Request-Id` уже есть. В `src/app.ts` настрой `logController` и добавь хук `onResponse` со строкой доступа. В `src/bookings.ts` замени `app.log` на дочерний логгер запроса. Запусти `npm run dev`, создай бронь через `curl` и посмотри на строки в терминале.

## Что должно быть в коде
- [ ] `logController: new LogController({ requestIdLogLabel: 'requestId', disableRequestLogging: true })`
- [ ] хук `onResponse`: `request.log.info({ method, url, statusCode, responseTime }, 'request completed')`, для 5xx — `error`
- [ ] в `POST /bookings`: `const log = request.log.child({ roomId })` и строки `booking created` / `booking rejected: overlap` через него

## Правила поведения
- [ ] входящий `X-Request-Id` возвращается в ответе, мусор в нём заменяется UUID
- [ ] все строки лога запроса содержат `requestId`
- [ ] на запрос ровно одна строка `request completed` уровня `info` с `method`, `url`, `statusCode`, `responseTime`, строк `incoming request` нет
- [ ] `booking created` содержит `requestId`, `roomId` и `bookingId`
- [ ] у двух параллельных броней свои `requestId` и `roomId`
- [ ] отказ из-за пересечения логируется с `requestId` и `roomId`
- [ ] на `500` есть строка уровня `error` с `requestId` и `err.stack`, клиент получает только `Internal Server Error`
- [ ] `400` и `404` не пишутся уровнем `error`

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 32 «Структурированные логи», упражнение 1. Ветки: `lesson-topic-32-exercise-01-request-id-logs` (старт), `answer-topic-32-exercise-01-request-id-logs` (решение).
