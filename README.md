# Доменные ошибки и сервисный слой

## Что здесь важно понять
- Сейчас правила «комната должна существовать» и «имя уникально» живут прямо в маршрутах и бросают `HttpError(404, …)`. Код предметной области знает про HTTP-статусы. Вызвать его из фоновой задачи (S7) или проверить без Fastify неудобно.
- Решение: **сервисный слой**. `RoomService` содержит правила и бросает **доменные ошибки** из темы 04: `NotFoundError`, `ConflictError`, `ValidationError`. Все они наследуют `AppError` с полями `code`, `status`, `details` и `cause`. Маршрут становится тонким: разобрал запрос, вызвал сервис, ответил.
- Перевод в HTTP — одно место, обработчик ошибок: `if (err instanceof AppError) → reply.code(err.status)…`. Проверяй **базовый класс**, а не перечисляй подклассы. Тогда новая ошибка (`BookingOverlapError` в S5) заработает без правки обработчика.
- `status` в доменной ошибке — подсказка HTTP-слою, а не зависимость от Fastify. Так же устроен `DomainError` в NestJS-части курса (S8).
- `cause` хранит исходную ошибку (например, ошибку уникального индекса Postgres). Это ценно для лога и опасно для клиента, поэтому в ответ попадают только `code`, `message`, `details`.
- 404 на неизвестный маршрут по-прежнему отдаёт `setNotFoundHandler`. Это ошибка маршрутизации, а не предметной области.

## Небольшой пример
```ts
export class RoomService {
  constructor(private readonly store: RoomStore) {}

  get(id: number): Room {
    const room = this.store.get(id);
    if (!room) throw new NotFoundError('Room', id); // «Room 99 not found», 404
    return room;
  }
}

// маршрут
app.get('/:id', opts, async (request) => rooms.get(request.params.id));
```

## Почему это полезно
Сервис тестируется обычными вызовами функций, без `inject()`. Те же правила понадобятся в нескольких местах: в API, в фоновой задаче, в CLI-импорте комнат. В S5 хранилище заменит репозиторий на Postgres, и сервис превратит ошибку `23505` (unique violation) в тот же `ConflictError` с `cause`. Маршруты и обработчик ошибок при этом не изменятся.

## Практика
Допиши `RoomService` в `src/rooms-service.ts` (`src/domain-errors.ts` уже готов, это ошибки из темы 04 плюс `ConflictError`). Переведи маршруты комнат на сервис, а в `errorHandler` добавь ветку для `AppError`. Заодно замени `HttpError` в `idempotency.ts`, `query.ts` и `routes/users.ts` на доменные ошибки и удали `HttpError`.

## Что должно быть в коде
- [ ] `RoomService`: `get`, `create`, `replace`, `update`, `delete` с `NotFoundError`/`ConflictError`
- [ ] маршруты комнат вызывают сервис и не работают с `store` напрямую
- [ ] `err instanceof AppError` в обработчике ошибок, без `cause` в ответе

## Правила поведения
- [ ] `service.get(99)` — `NotFoundError` (это `AppError`), `NOT_FOUND`, `404`, `Room 99 not found`
- [ ] `service.create` обрезает имя; занятое имя (`бета`) — `ConflictError` (`CONFLICT`, `409`), комната не создаётся
- [ ] `replace`, `update`, `delete` несуществующей — `NotFoundError`
- [ ] переименование в чужое имя — `ConflictError`, в своё (`бета`) — можно
- [ ] `GET /rooms/99` — ровно `{ error: { code: 'NOT_FOUND', message: 'Room 99 not found' } }`
- [ ] `POST` с занятым именем — `409`, `DELETE /rooms/99` — `404`
- [ ] любой наследник `AppError` (например, со статусом `423` и `details`) отдаётся со своим статусом, кодом и `details`
- [ ] текст `cause` в ответ не попадает

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 13 «Единый формат ошибок», упражнение 2. Ветки: `lesson-topic-13-exercise-02-domain-errors` (старт), `answer-topic-13-exercise-02-domain-errors` (решение).
