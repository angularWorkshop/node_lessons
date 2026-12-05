# Swagger: документация из кода

В S7 ты подключал `@fastify/swagger`, и документация собиралась из JSON-схем маршрутов. В Nest её собирает `@nestjs/swagger` — из контроллеров, DTO и специальных декораторов. Итог тот же: OpenAPI-документ на `/docs-json` и интерактивный Swagger UI на `/docs`.

## Что здесь важно понять

- `DocumentBuilder` задаёт шапку документа: название, версию, схемы авторизации (`addBearerAuth()`).
- `SwaggerModule.createDocument(app, config)` обходит все контроллеры и строит документ, `SwaggerModule.setup('docs', app, document)` вешает UI и JSON.
- Маршруты и параметры Nest находит сам, а вот **поля DTO — нет**: TypeScript-типов в рантайме нет. Каждое поле описывается `@ApiProperty({ example, minimum, ... })`, необязательное — `@ApiPropertyOptional`. (Есть плагин компилятора, который делает это автоматически, но он работает только при сборке через Nest CLI, а у нас её нет.)
- Ответы описываются декораторами: `@ApiOkResponse({ type: [RoomDto] })` — массив, `@ApiCreatedResponse`, `@ApiConflictResponse`…
- `@ApiTags('rooms')` группирует эндпоинты, `@ApiBearerAuth()` помечает, что нужен токен — в UI появится кнопка «Authorize».
- С Fastify-адаптером Swagger UI раздаёт статику через `@fastify/static` — он уже в зависимостях.

## Небольшой пример

```ts
export class BookingDto {
  @ApiProperty({ example: '2026-12-07T09:00:00.000Z', format: 'date-time' })
  startsAt: Date;
}

@ApiTags('bookings')
@Controller('bookings')
export class BookingsController {
  @Get(':id')
  @ApiOkResponse({ type: BookingDto })
  @ApiNotFoundResponse({ description: 'Нет такой брони' })
  findOne(@Param('id', ParseIntPipe) id: number) { ... }
}
```

## Почему это полезно

Документация живёт рядом с кодом и не отстаёт от него: переименовал поле в DTO — схема поменялась. Фронтенд генерирует по `/docs-json` типизированный клиент, тестировщик дёргает API из браузера через Swagger UI. А контракт API становится видимым для ревью: сразу заметно, что `POST` забыли пометить как требующий токен.

## Практика

Контроллер комнат и DTO с правилами `class-validator` готовы. Подключи Swagger и размети DTO и контроллер так, чтобы документ полностью описывал API. Открой `/docs` в превью (`npm run dev`) — увидишь результат.

## Что должно быть

- [ ] `setupSwagger`: `DocumentBuilder` с названием, версией `1.0`, `addBearerAuth()`; документ на `/docs`
- [ ] поля `CreateRoomDto` и `RoomDto` описаны `@ApiProperty` / `@ApiPropertyOptional` с примерами и ограничениями
- [ ] контроллер: `@ApiTags('rooms')`, ответы `GET` и `POST`, `409`, `@ApiBearerAuth()` на `POST`

## Правила поведения

- [ ] `/docs-json`: заголовок «API бронирования переговорок», версия `1.0`
- [ ] `/docs` отдаёт HTML
- [ ] `GET` и `POST /rooms` с тегом `rooms`
- [ ] в `CreateRoomDto` обязательны `name` и `capacity`, `floor` — нет
- [ ] `capacity` в схеме: `minimum` 1, `maximum` 100, `example` 6
- [ ] `GET /rooms` → `200` массив `RoomDto`
- [ ] `POST /rooms` → `201` `RoomDto` и описан `409`
- [ ] `POST /rooms` требует `bearer`

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/swagger.ts`
- `src/rooms/room.dto.ts`
- `src/rooms/rooms.controller.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 44 «Конфиг и Swagger», упражнение 2. Ветки: `lesson-topic-44-exercise-02-swagger-docs` (старт), `answer-topic-44-exercise-02-swagger-docs` (решение).
