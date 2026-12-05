# Чем роутинг Fastify отличается от нашего

## Что здесь важно понять
- Наш роутер из S2 на `DELETE /rooms` отвечал `405 Method Not Allowed` с заголовком `Allow`. **Fastify отвечает `404`**. Его роутер ищет пару «метод + путь», и если пары нет, это для него просто «не найдено». Клиент при этом не узнаёт, что ресурс есть и с ним можно работать другим методом.
- Вернуть 405 можно своими силами. Хук `onRoute` вызывается на каждый зарегистрированный маршрут, из него собираем таблицу «шаблон пути → методы». В `setNotFoundHandler` проверяем, подходит ли путь под какой-то шаблон. Если подходит — `405` и `Allow`, если нет — `404`. Хук должен стоять **до** регистрации маршрутов, иначе он их не увидит.
- Для каждого `GET` Fastify сам создаёт `HEAD`, поэтому в `Allow` для `/rooms` будет `GET, HEAD, POST`. Так и должно быть: `HEAD /rooms` действительно работает.
- **Завершающий слэш в Fastify значим.** `GET /rooms/` не равен `GET /rooms`: он попадает в `/rooms/:id` с `id === ''`. Наш роутер выбрасывал пустые сегменты, поэтому у него это был один и тот же путь. Опция `routerOptions: { ignoreTrailingSlash: true }` возвращает такое поведение.
- Битый percent-encoding (`/rooms/%E0%A4%A`) Fastify отбивает сам: `400 FST_ERR_BAD_URL` ещё до обработчика и даже до `setErrorHandler`. Ответ при этом в формате Fastify. К нашему формату его приведёшь в теме 13.

## Небольшой пример
```ts
const routes = new RouteTable();
app.addHook('onRoute', (route) => {
  for (const method of [route.method].flat()) routes.add(method, route.url);
});

app.setNotFoundHandler((request, reply) => {
  const path = request.url.split('?')[0]!;
  const allow = routes.allowedMethods(path);
  if (allow.length > 0) {
    return reply.code(405).header('allow', allow.join(', ')).send(errorBody('METHOD_NOT_ALLOWED', '…'));
  }
  return reply.code(404).send(errorBody('NOT_FOUND', '…'));
});
```

## Почему это полезно
Переезд на фреймворк незаметно меняет контракт. Тесты из S2 ловили 405, а с Fastify «из коробки» они бы упали. В финальном проекте один и тот же тест-сьют проверяет и Fastify-, и Nest-реализацию, поэтому такие детали фиксируем явно.

Со слэшем баги случаются постоянно: фронтенд склеил `baseUrl + '/'`, и вместо списка комнат пришло «некорректный id».

## Практика
Допиши `RouteTable` и `toRegExp` в `src/route-table.ts`. В `src/app.ts` включи `ignoreTrailingSlash`, повесь хук `onRoute` и обработчик `setNotFoundHandler`. Проверь: `curl -i -X DELETE localhost:3000/rooms`.

## Что должно быть в коде
- [ ] `RouteTable.add` / `allowedMethods` и `toRegExp` (`:param` → любой непустой сегмент без `/`)
- [ ] `Fastify({ routerOptions: { ignoreTrailingSlash: true } })`
- [ ] `addHook('onRoute', …)` до маршрутов и `setNotFoundHandler` с 405/404

## Правила поведения
- [ ] `DELETE /rooms` — `405 METHOD_NOT_ALLOWED`, `Allow: GET, HEAD, POST`
- [ ] `POST /rooms/1` — `405`, `Allow: DELETE, GET, HEAD, PATCH, PUT`
- [ ] `GET /nope`, `POST /nope`, `GET /rooms/1/extra` — `404 NOT_FOUND` в формате `{ error }`
- [ ] query-строка не мешает: `PATCH /rooms?limit=1` — `405`
- [ ] `GET /rooms/` — список, `GET /rooms/1/` — комната 1
- [ ] `DELETE /rooms/` — `405`, комната не удаляется
- [ ] `HEAD /rooms` — `200` без тела (Fastify делает сам)
- [ ] битый percent-encoding — `400 FST_ERR_BAD_URL` (пока в формате Fastify)

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 9 «Переезд на Fastify», упражнение 2. Ветки: `lesson-topic-09-exercise-02-routing-differences` (старт), `answer-topic-09-exercise-02-routing-differences` (решение).
