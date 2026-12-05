# Схемы для params и query

## Что здесь важно понять
- Схемы есть не только у тела. `schema.params` проверяет параметры пути, `schema.querystring` — query-строку, `schema.headers` — заголовки. Ошибку в любой из них ловит тот же `err.validation`. В `err.validationContext` лежит `'params'`, `'querystring'` или `'body'`, поэтому `details` строятся тем же кодом из прошлого упражнения.
- В URL всё строки. Fastify настраивает Ajv с `coerceTypes: 'array'`: `"2"` становится `2`, если в схеме `type: 'integer'`, а одиночное `?equipment=tv` становится `['tv']`, если в схеме `type: 'array'`. После схемы `request.params.id` — уже число. `parseId` из S2 больше не нужен: `'abc'`, `'0'`, `'1.5'` отсекает `type: 'integer', minimum: 1`.
- Строгий query из темы 08 выражается схемой. Неизвестный параметр отсекает `additionalProperties: false` (работает, потому что мы выключили `removeAdditional`). Повтор скалярного параметра (`?limit=1&limit=2`) приходит массивом и не проходит `type: 'integer'`. Значения по умолчанию подставляет `default`.
- Схема не умеет сравнивать два поля между собой (`minCapacity ≤ maxCapacity`). Такие правила остаются в коде, после схемы: `toListQuery`.
- Ajv приводит `'01'` к `1`. В S2 мы отвечали на это `400`. Теперь такой id допустим. Это осознанное упрощение: оба варианта указывают на одну и ту же комнату.

## Небольшой пример
```ts
export const roomIdParamsSchema = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'integer', minimum: 1, maximum: 2147483647 } },
} as const;

app.get<{ Params: { id: number } }>('/rooms/:id', { schema: { params: roomIdParamsSchema } }, async (request) => {
  const room = store.get(request.params.id); // уже number
  // …
});
```

## Почему это полезно
`parseListQuery` из S2 занимал 50 строк. Схема описывает то же самое без ручных проверок, и она же попадёт в OpenAPI-документацию. Типы в обработчике честные: generic `Querystring`/`Params` описывает данные **после** схемы, а не сырые строки.

## Практика
В `src/schemas.ts` опиши `roomIdParamsSchema` и `listQuerySchema`: маршруты уже на них ссылаются. В `src/query.ts` допиши `toListQuery`: правило `minCapacity ≤ maxCapacity` и нормализацию. Попробуй: `curl -s "localhost:3000/rooms?minCapasity=8"`.

## Что должно быть в коде
- [ ] `roomIdParamsSchema`: целое `id` от 1
- [ ] `listQuerySchema`: все параметры из темы 08, `default` для `sort`, `limit`, `offset`, `additionalProperties: false`
- [ ] `toListQuery`: проверка `minCapacity > maxCapacity` и нормализация `equipment`/`q`

## Правила поведения
- [ ] `GET /rooms` — `limit: 20`, `offset: 0`
- [ ] `?minCapacity=8&sort=-capacity&limit=2` — `limit` в ответе число `2`, `total: 3`, порядок `Гамма`, `Бета`
- [ ] `?equipment=projector` работает как массив, два `equipment` — нужно всё перечисленное
- [ ] `?minCapasity=8` — `400 VALIDATION`, поле `minCapasity`
- [ ] `?limit=1&limit=2` — `400` по `limit`
- [ ] `limit=0`, `limit=101`, `offset=-1`, `sort=size`, `minCapacity=abc` — `400` по своему полю
- [ ] `minCapacity=10&maxCapacity=5` — `400` по `minCapacity`
- [ ] `GET /rooms/2` — `200`
- [ ] id `abc`, `0`, `-1`, `1.5` — `400` по полю `id` для `GET`, `PATCH`, `DELETE`; для `PUT` с плохим телом в `details` тоже есть `id`

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 10 «Валидация и сериализация», упражнение 2. Ветки: `lesson-topic-10-exercise-02-params-query-schema` (старт), `answer-topic-10-exercise-02-params-query-schema` (решение).
