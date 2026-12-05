# RoomsRepository: весь SQL в одном месте

## Что здесь важно понять
- Сейчас SQL размазан по обработчикам: `GET /rooms/:id`, `POST`, `DELETE` сами зовут `db.query`, а поиск живёт в `rooms.ts`. Захочешь поменять схему или перейти на ORM — придётся перечитать всё приложение.
- **Репозиторий** — класс, который знает, как хранятся комнаты, и даёт остальному коду методы на языке предметной области: `list`, `findById`, `create`, `delete`. Снаружи не видно ни SQL, ни таблиц.
- Обработчик после этого занимается только HTTP: разобрать запрос, вызвать репозиторий, выбрать статус. Ветка «нет комнаты → 404» остаётся в обработчике: `null` из `findById` — это «не нашёл», а не ошибка.
- Ошибки Postgres тоже переводятся в репозитории. `23505` (нарушена уникальность) превращается в `conflict(…)` — доменную ошибку со статусом 409. Обработчик не должен знать коды Postgres.
- Репозиторий получает базу в конструкторе: `new RoomsRepository(db)`. В следующем упражнении это окупится.
- Не путай с «репозиторием на каждую таблицу ради паттерна». Нужен ровно тот набор методов, который требуется приложению. `findAllWithFiltersAndSortingAndPaging` не нужен, хватит `list(query)`.

## Небольшой пример
```ts
export class RoomsRepository {
  constructor(private readonly db: Db) {}

  async findById(id: number): Promise<Room | null> {
    const { rows } = await this.db.query<Room>(
      'SELECT id, name, capacity FROM rooms WHERE id = $1', [id]);
    return rows[0] ?? null;
  }
}

// в обработчике
const room = await rooms.findById(request.params.id);
if (!room) throw notFound(`Room ${request.params.id} not found`);
```

## Почему это полезно
SQL в одном файле проще читать, ревьюить и оптимизировать. Видно сразу, какие запросы приложение вообще делает. Репозиторий можно тестировать отдельно от HTTP. А когда в topic-26 комнаты переедут на Drizzle, поменяется один файл, и обработчики этого не заметят.

## Практика
В `src/rooms.repository.ts` лежит каркас класса с методами-заглушками. Перенеси туда SQL из `src/app.ts` и `searchRooms` из `src/rooms.ts`. В `rooms.ts` оставь типы, схему query и whitelist сортировок. Затем переведи обработчики на `new RoomsRepository(db)`.

## Что должно быть в коде
- [ ] `RoomsRepository` с методами `list`, `findById`, `create`, `delete`
- [ ] `create` ловит `23505` и бросает `conflict(…)` (код `CONFLICT`)
- [ ] в `src/app.ts` нет `db.query` и SQL — только вызовы репозитория

## Правила поведения
- [ ] `create` возвращает комнату с `id`
- [ ] `create` с занятым именем — `AppError` 409 `CONFLICT`, а не ошибка Postgres
- [ ] `findById` — комната или `null`
- [ ] `list` фильтрует, сортирует и возвращает конверт страницы
- [ ] `delete` — `true`, если удалил, `false`, если комнаты не было
- [ ] HTTP-контракт прежний: 201 с `Location`, 409, 200, 204, 404
- [ ] в `src/app.ts` нет SQL

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 23 «Где живёт SQL: репозиторий», упражнение 1. Ветки: `lesson-topic-23-exercise-01-rooms-repository` (старт), `answer-topic-23-exercise-01-rooms-repository` (решение).
