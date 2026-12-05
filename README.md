# JSON-тело и создание комнаты

## Что здесь важно понять
- JSON API начинается с заголовка: если `Content-Type` не `application/json`, отвечай `415 Unsupported Media Type`. Параметры вроде `; charset=utf-8` допустимы, поэтому сравнивай только часть до `;`.
- Лимит размера тела обязателен. Без него любой клиент отправит гигабайт и съест память сервера. Превышение — `413 Payload Too Large`.
- Проверяй размер дважды: сначала по заголовку `Content-Length` (быстрый отказ), потом по факту, пока читаешь чанки. Заголовку клиент может соврать.
- Пустое тело и синтаксически битый JSON — это `400` с кодом `INVALID_JSON`. Неверные данные внутри корректного JSON — `400 VALIDATION` из прошлого упражнения.
- Успешное создание — это `201 Created`, заголовок `Location: /rooms/<id>` и созданный объект в теле.
- Конфликт с уже существующими данными (имя занято) — это `409 Conflict`, а не 400: сам запрос корректен.

## Небольшой пример
```ts
let size = 0;
for await (const chunk of req) {
  size += (chunk as Buffer).length;
  if (size > limit) {
    throw new HttpError(413, 'PAYLOAD_TOO_LARGE', `Body must not exceed ${limit} bytes`);
  }
  chunks.push(chunk as Buffer);
}
```
Остановись сразу, как только превысил лимит, и не копи лишнего.

## Почему это полезно
Порядок проверок виден клиенту: сначала 415, потом 413, потом `INVALID_JSON`, потом `VALIDATION`, потом 409. Каждый код говорит, что именно чинить. Форма бронирования на фронтенде по-разному показывает «сервер не понял формат» и «такая комната уже есть».

`Location` позволяет клиенту сразу перейти к созданной комнате, не угадывая её id.

## Практика
Продолжаем с того места, где остановились: допиши `readJson(req)` в `src/http.ts` и маршрут `POST /rooms` в `src/app.ts`. Руками проверь так: `npm run dev`, затем `curl -i -X POST http://localhost:3000/rooms -H 'content-type: application/json' -d '{"name":"Дельта","capacity":6}'`.

## Что должно быть в коде
- [ ] `readJson(req, limit = BODY_LIMIT)` в `src/http.ts` с проверками 415, 413 и `INVALID_JSON`
- [ ] `POST /rooms`: `readJson` → `validateRoomInput(body, false)` → проверка имени → `store.create`

## Правила поведения
- [ ] `GET /rooms` на пустом хранилище — `200`, `Content-Type: application/json; charset=utf-8`, тело `[]`
- [ ] `GET /rooms` возвращает созданные комнаты по возрастанию id
- [ ] `POST /rooms` — `201`, заголовок `Location: /rooms/1`, тело `{ id: 1, name: 'Альфа', capacity: 4, equipment: ['tv'] }`
- [ ] `name` обрезается по краям, `equipment` по умолчанию `[]`
- [ ] битый JSON — `400 INVALID_JSON`
- [ ] пустое тело — `400 INVALID_JSON`
- [ ] `Content-Type: application/x-www-form-urlencoded` — `415 UNSUPPORTED_MEDIA_TYPE`
- [ ] `application/json; charset=utf-8` принимается — `201`
- [ ] тело больше 1 МБ — `413 PAYLOAD_TOO_LARGE`
- [ ] имя уже занято, в том числе в другом регистре (`альфа` после `Альфа`) — `409 CONFLICT`

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 7 «JSON API: CRUD комнат», упражнение 2. Ветки: `lesson-topic-07-exercise-02-json-body` (старт), `answer-topic-07-exercise-02-json-body` (решение).
