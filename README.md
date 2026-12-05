# Один обработчик для всех ошибок

## Что здесь важно понять
- Ошибки в API бывают трёх видов. **Наши ожидаемые** (`throw new HttpError(404, …)`) — это часть контракта. **Ошибки фреймворка** (чужой `Content-Type`, битый JSON, слишком большое тело, кривой URL) — тоже вина клиента, но их бросает Fastify со своими кодами `FST_ERR_*`. **Неожиданные** (упала БД, опечатка в коде) — это вина сервера.
- Клиенту нужен один формат на всё: `{ error: { code, message, details? } }` и стабильные коды. `FST_ERR_CTP_INVALID_JSON_BODY` — деталь реализации. Перейдёшь на NestJS (S8), и коды поменяются, а фронтенд сломается. Поэтому маппим их на свои: `UNSUPPORTED_MEDIA_TYPE`, `PAYLOAD_TOO_LARGE`, `INVALID_JSON`, `BAD_REQUEST`.
- `setErrorHandler` ловит ошибки из хуков, валидации, парсинга тела и обработчиков. Но часть ошибок Fastify отбивает **до** маршрутизации (битый percent-encoding в URL). Они приходят в отдельную опцию `frameworkErrors`, туда и отдаём их тем же обработчиком.
- Неожиданная ошибка → `500` и ровно `{ error: { code: 'INTERNAL', message: 'Internal Server Error' } }`. Текст исключения может содержать адрес БД, SQL или путь к файлу, наружу его отдавать нельзя. Подробности уходят в лог уровня `error` вместе с `reqId`.
- Ожидаемые ошибки (4xx) в лог `error` **не пишем**. Иначе каждый кривой запрос бота будит дежурного, и настоящие сбои тонут в шуме.
- Ошибка с `statusCode ≥ 500` от сторонней библиотеки — тоже «неожиданная»: `500 INTERNAL`.

## Коды ошибок курса
Один словарь на весь курс: от `node:http` в S2 до NestJS в S8 и финального проекта S9. Коды короткие, без суффиксов вроде `_ERROR`.

| HTTP | `code` | Когда |
|---|---|---|
| 400 | `VALIDATION` | тело, query или параметры пути не прошли проверку; `details` — массив `{ field, message }` |
| 400 | `INVALID_JSON`, `BAD_REQUEST` | битый JSON; прочие ошибки запроса без своего кода |
| 401 | `UNAUTHORIZED` | нет токена или он недействителен (S6) |
| 403 | `FORBIDDEN` | токен есть, прав нет (S6) |
| 404 | `NOT_FOUND` | ресурса или маршрута нет |
| 409 | `CONFLICT` | общий конфликт состояния |
| 413 / 415 | `PAYLOAD_TOO_LARGE` / `UNSUPPORTED_MEDIA_TYPE` | тело слишком большое / не JSON |
| 500 | `INTERNAL` | всё неожиданное, без подробностей |

Доменные коды уточняют общий и идут с тем же статусом: `BOOKING_OVERLAP` (409, бронь пересекается с другой), `ROOM_NAME_TAKEN` и `EMAIL_TAKEN` (409), `IDEMPOTENCY_KEY_REUSED` (422), `RATE_LIMITED` (429, S6). Фронтенд обрабатывает знакомый доменный код отдельно, а незнакомый — по статусу.

## Небольшой пример
```ts
const FASTIFY_ERRORS = {
  FST_ERR_CTP_INVALID_MEDIA_TYPE: { status: 415, code: 'UNSUPPORTED_MEDIA_TYPE', message: '…' },
  // …
};

const known = err.code ? FASTIFY_ERRORS[err.code] : undefined;
if (known) return reply.code(known.status).send(errorBody(known.code, known.message));

// Fastify({ frameworkErrors: (err, request, reply) => errorHandler(err, request, reply) })
```

## Почему это полезно
Фронтенд пишет один перехватчик ошибок: смотрит на `error.code` и показывает нужное сообщение. Монитор считает долю `500` и не путает их с `400`. Безопасник не находит в ответах внутренних адресов. Тот же контракт в S8 реализует exception filter Nest, а в финальном проекте один тест-сьют проверяет обе реализации.

## Практика
Доделай `errorHandler` в `src/errors.ts`: таблица ошибок Fastify и общий случай для 4xx. В `src/app.ts` подключи его к `frameworkErrors`. Проверь: `curl -i -X POST localhost:3000/rooms -H 'content-type: application/json' -d '{'`.

## Что должно быть в коде
- [ ] таблица `FST_ERR_*` → `{ status, code, message }`
- [ ] прочие 4xx — код `BAD_REQUEST`, 5xx и неизвестные — `500 INTERNAL` с логом
- [ ] `frameworkErrors` в опциях Fastify

## Правила поведения
- [ ] `application/x-www-form-urlencoded` — `415 UNSUPPORTED_MEDIA_TYPE`
- [ ] тело больше 1 МБ — `413 PAYLOAD_TOO_LARGE`
- [ ] битый JSON и пустое JSON-тело — `400 INVALID_JSON`
- [ ] битый percent-encoding в URL — `400 BAD_REQUEST`, тело ровно `{ error }`
- [ ] у любой ошибки (404, 405, 400, 409, битый URL, битый JSON) тело — только `{ error }` с ключами `code`, `message`, `details`, код не начинается с `FST_`
- [ ] валидация — по-прежнему `400 VALIDATION` с `details`
- [ ] сбой хранилища — ровно `{ error: INTERNAL }`, текст причины только в логе `error`
- [ ] `400`, `404`, `409`, `415` не пишут строк уровня `error`

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 13 «Единый формат ошибок», упражнение 1. Ветки: `lesson-topic-13-exercise-01-error-handler` (старт), `answer-topic-13-exercise-01-error-handler` (решение).
