# JSON Schema для тела запроса

## Что здесь важно понять
- В S2 тело проверял `validateRoomInput`: 60 строк ручных `typeof` и `if`. В Fastify правила описывают **JSON Schema** в опции маршрута `schema: { body }`. Fastify компилирует схему через Ajv при старте и проверяет тело **до** обработчика. Невалидный запрос до твоего кода не дойдёт.
- Ошибка схемы попадает в `setErrorHandler` с полем `err.validation`: это массив ошибок Ajv с `keyword`, `instancePath`, `params` и `message`. Наша задача — превратить его в привычный `400 VALIDATION` с `details: [{ field, message }]`.
- **Ловушка №1.** По умолчанию Fastify настраивает Ajv с `removeAdditional: true`. С `additionalProperties: false` лишние поля **молча вырезаются**, ошибки нет. Клиент прислал `{ "id": 5, … }` и не узнал, что поле проигнорировано. Наш контракт — `400`, поэтому ставим `removeAdditional: false`.
- **Ловушка №2.** Ajv останавливается на первой ошибке. Чтобы в `details` попали все поля, нужен `allErrors: true`.
- **Особенность.** Fastify включает приведение типов (`coerceTypes: 'array'`): `"capacity": "6"` станет `6`, а `"equipment": "tv"` станет `["tv"]`. Для query-строки (там всё строки) это то, что нужно, а для JSON-тела — компромисс. Его мы принимаем ради одной настройки на всё приложение.
- `default` в схеме работает: Ajv подставит `equipment: []`, если поля нет. Для `PATCH` нужна отдельная схема без `required` и без `default`, иначе частичное обновление сотрёт оборудование.
- Схема не умеет «обрезать пробелы». Нормализация (`trim`, удаление повторов) остаётся в коде: `normalizeRoomInput`.

## Небольшой пример
```ts
app.post<{ Body: RoomInput }>('/rooms', { schema: { body: roomBodySchema } }, async (request, reply) => {
  const input = normalizeRoomInput(request.body); // тело уже проверено
  // …
});

// в обработчике ошибок
if (err.validation) {
  return reply.code(400).send(errorBody('VALIDATION', 'Invalid request body', validationDetails(err)));
}
```

## Почему это полезно
Схема — это одновременно проверка, документация (в теме 36 из этих схем соберётся OpenAPI) и быстрый скомпилированный валидатор. Правила лежат рядом с маршрутом, их видно с первого взгляда. Ручную проверку легко забыть обновить, со схемой так не получится.

## Практика
Опиши `roomBodySchema` и `roomPatchSchema` в `src/schemas.ts`: маршруты уже на них ссылаются. В `src/app.ts` настрой `ajv.customOptions`, в `src/errors.ts` допиши `validationDetails` и ветку `err.validation`.

## Что должно быть в коде
- [ ] две схемы в `src/schemas.ts` с правилами из S2 и `additionalProperties: false`
- [ ] `ajv: { customOptions: { removeAdditional: false, allErrors: true } }`
- [ ] `validationDetails(err)` и `400 VALIDATION` в обработчике ошибок

## Правила поведения
- [ ] корректный `POST` — `201`, имя обрезано, `equipment` по умолчанию `[]` и без повторов
- [ ] `{ capacity: 0 }` — `400 VALIDATION`, в `details` поля `capacity` и `name`
- [ ] нет `name` — `{ field: 'name', message: 'is required' }`
- [ ] лишнее поле `id` — `{ field: 'id', message: 'unknown field' }`, комната не создаётся
- [ ] имя из пробелов или длиннее 100 символов — ошибка по `name`
- [ ] `capacity` `1.5`, `1001`, `"много"` — ошибка по `capacity`
- [ ] `equipment`-объект, пустая строка в массиве (`equipment.1`), больше 20 элементов — `400`
- [ ] тело-массив — ошибка с полем `(body)`
- [ ] `PUT` без `name` — `400`, полный `PUT` сбрасывает `equipment` в `[]`
- [ ] `PATCH {}` — `200` без изменений, `PATCH { capacity: -5, color }` — `400` по обоим полям, комната не меняется

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 10 «Валидация и сериализация», упражнение 1. Ветки: `lesson-topic-10-exercise-01-body-schema` (старт), `answer-topic-10-exercise-01-body-schema` (решение).
