# Query-DTO и PartialType

DTO описывают не только тело `POST`. Query-параметры (`?minCapacity=8&limit=20`) — тоже вход от клиента, и их тоже надо проверять. А для `PATCH` нужен DTO «то же, что при создании, но всё необязательное» — и копировать поля руками не хочется.

## Что здесь важно понять

- `@Query() query: ListRoomsQuery` — весь query-string превращается в экземпляр DTO и проходит `ValidationPipe`, как тело.
- В query **всё приходит строками**: `?limit=20` — это `"20"`. `@IsInt()` такую строку не пропустит. Перед проверкой строку надо преобразовать: `@Type(() => Number)` из `class-transformer`.
- Значения по умолчанию — обычные инициализаторы полей: `limit: number = 10`. При `transform: true` они сохраняются, если параметр не передан.
- `@IsIn(['name', 'capacity'])` — белый список значений: в `ORDER BY` никогда не попадёт что-то чужое.
- `PartialType(CreateRoomDto)` из `@nestjs/mapped-types` создаёт класс с теми же полями и правилами, но каждое — `@IsOptional()`. Есть ещё `PickType`, `OmitType`, `IntersectionType`.

## Небольшой пример

```ts
export class ListBookingsQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  roomId?: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;
}

export class UpdateBookingDto extends PartialType(CreateBookingDto) {}
```

`GET /bookings?roomId=3` даст в обработчике `{ roomId: 3, page: 1 }` — числа, а не строки.

## Почему это полезно

В S2 ты разбирал `URLSearchParams` и проверял каждое число руками, а в S3 писал querystring-схему. Здесь та же работа — несколько декораторов, и ошибка в типах не просочится в сервис: `offset + limit` не превратится в `"1" + "2" = "12"`. `PartialType` держит `PATCH` в синхроне с `POST`: добавил поле с правилами в `CreateRoomDto` — оно сразу появилось и в обновлении.

## Практика

Контроллер (`GET /rooms` с `@Query()`, `PATCH /rooms/:id`) и сервис готовы. Опиши два DTO: query-параметры списка и тело обновления.

## Что должно быть

- [ ] `ListRoomsQuery`: `minCapacity` (необязательное целое ≥ 1), `sort` (`name` | `capacity`), `limit` (1..50, по умолчанию 10), `offset` (≥ 0, по умолчанию 0)
- [ ] у числовых полей — `@Type(() => Number)`
- [ ] `UpdateRoomDto extends PartialType(CreateRoomDto)`

## Правила поведения

- [ ] `GET /rooms` без параметров → все комнаты
- [ ] `?minCapacity=8` → только комнаты с `capacity ≥ 8`
- [ ] `?minCapacity=abc` → `400`
- [ ] `?sort=capacity` сортирует по вместимости, `?sort=price` → `400`
- [ ] `?limit=2&offset=1` → вторая и третья комнаты, `?limit=51` → `400`
- [ ] без `limit` отдаётся не больше 10 комнат
- [ ] `PATCH /rooms/1 { capacity: 20 }` → `200`, имя не изменилось
- [ ] `PATCH` с `capacity: 0`, `name: 5` или лишним полем → `400`

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/rooms/update-room.dto.ts`
- `src/rooms/list-rooms.query.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 40 «DTO и валидация», упражнение 2. Ветки: `lesson-topic-40-exercise-02-query-and-update` (старт), `answer-topic-40-exercise-02-query-and-update` (решение).
