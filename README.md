# Спецификация из схем: @fastify/swagger

## Что здесь важно понять
- OpenAPI — машиночитаемое описание API: пути, параметры, тела, ответы, ошибки. По нему фронтенд генерирует типизированный клиент, QA — тесты, а партнёр читает документацию в Swagger UI. Это контракт между сервером и всеми его клиентами.
- Писать спецификацию руками рядом с кодом — значит гарантировать, что они разойдутся. В Fastify источник уже есть: JSON Schema маршрутов (TypeBox из S3), по которой сервер валидирует запросы и сериализует ответы. `@fastify/swagger` собирает спецификацию **из тех же схем**. Документация не может соврать о валидации, потому что это одна и та же схема.
- Плагин собирает маршруты хуком `onRoute`. Значит, его нужно зарегистрировать **до** маршрутов: всё, что объявлено раньше, в спецификацию не попадёт. Это частая причина пустого `paths`.
- `@fastify/swagger-ui` раздаёт интерфейс на `/docs` и JSON на `/docs/json`. Статику он отдаёт через `@fastify/static`, который ставится вместе с ним. В S8 на Nest его пришлось добавлять руками, иначе UI молча не поднимался.
- Что попадает в спецификацию: `params` → параметры пути (`/rooms/:id` превращается в `/rooms/{id}`), `querystring` → query-параметры, `body` → `requestBody`, `response` → ответы по кодам. Сверху — `tags` (группы в UI) и `summary` (строка описания).
- Общую схему ошибки регистрируй один раз через `app.addSchema({ $id: 'Error', ... })`, а в маршрутах ссылайся на неё: `{ $ref: 'Error#' }`. Опция `refResolver.buildLocalReference` кладёт её в `components.schemas.Error`, а не под безликим `def-0`.
- Служебные маршруты (`/health`) — не часть контракта: `schema: { hide: true }`.

## Небольшой пример
```ts
app.post('/rooms', {
  schema: {
    tags: ['rooms'],
    summary: 'Создать комнату',
    body: RoomInput,
    response: { 201: Room, 400: ErrorRef, 409: ErrorRef },
  },
}, handler);
```

## Почему это полезно
Фронтенд-разработчик открывает `/docs` и видит: `POST /rooms` принимает `name` до 100 символов, возвращает `201` с `Room` или `409` с ошибкой единого формата. Ему не нужно читать код и спрашивать в чате. Схема ответа заодно защищает от утечек: поля, которых нет в `Room`, сериализатор не отправит.

## Практика
Пакеты уже установлены. В `src/swagger.ts` зарегистрируй `@fastify/swagger` и `@fastify/swagger-ui`. В `src/errors.ts` объяви `ErrorSchema`/`ErrorRef` и зарегистрируй схему. В `src/app.ts` вызови `registerSwagger(app)` до маршрутов и скрой `/health`. В `src/rooms.ts` добавь всем маршрутам `tags: ['rooms']`, `summary` и ответы с ошибками. Брони пока не трогай, ими займёмся в следующем упражнении. Открой превью на `/docs`.

## Что должно быть в коде
- [ ] `registerSwagger`: `openapi: '3.0.3'`, `info: { title: 'Rooms API', version: '1.0.0' }`, теги `rooms` и `bookings`, `refResolver.buildLocalReference` по `$id`; UI на `/docs`
- [ ] `ErrorSchema` с `$id: 'Error'`, `ErrorRef = { $ref: 'Error#' }`, `app.addSchema(ErrorSchema)`
- [ ] `/health` с `hide: true`
- [ ] маршруты `/rooms`: `tags`, `summary`, успешный ответ (`200` / `201` / `204`), ошибки `400`, `404`, `409` там, где они возможны

## Правила поведения
- [ ] `GET /docs/json` — `200`, `openapi` 3.x, `info.title: 'Rooms API'`, `info.version: '1.0.0'`
- [ ] в `paths` есть `/rooms` (get, post), `/rooms/{id}` (get, patch, delete), `/bookings`, `/bookings/{id}`
- [ ] `/health` и `/docs*` в `paths` нет
- [ ] тело `POST /rooms`: `required` — `name` и `capacity`, `additionalProperties: false`, `maxLength` 100
- [ ] query `GET /rooms` — `minCapacity`, `limit`, `offset`, все необязательные
- [ ] у каждой операции `/rooms*` есть `summary` и теги `['rooms']`
- [ ] `201` у `POST /rooms` описан схемой с `id`, `name`, `capacity`; у `DELETE` есть `204`
- [ ] `400`, `404`, `409` ссылаются на `#/components/schemas/Error`
- [ ] `GET /docs` отдаёт HTML
- [ ] API работает как раньше: `201` и `404` в едином формате ошибок

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 36 «OpenAPI», упражнение 1. Ветки: `lesson-topic-36-exercise-01-swagger-from-schemas` (старт), `answer-topic-36-exercise-01-swagger-from-schemas` (решение).
