# Общее хранилище через decorate

## Что здесь важно понять
- Передавать хранилище в опции каждого плагина неудобно. Плагинов станет десять, и каждому нужен `store`. В Fastify общие зависимости вешают на экземпляр **декоратором**: `app.decorate('rooms', store)`. После этого в любом плагине доступно `app.rooms`.
- Плагины в Fastify **инкапсулированы**. Декоратор, добавленный внутри плагина, виден только этому плагину и его детям, а родителю и соседям — нет. Хранилище нужно всем, поэтому плагин `store` оборачивают в **`fastify-plugin`** (`fp`). `fp` снимает инкапсуляцию, и декораторы попадают в того, кто зарегистрировал плагин, то есть в корень.
- Порядок важен. Плагины загружаются по очереди, поэтому `store` должен быть зарегистрирован **раньше** маршрутов, которые читают `app.rooms`. Если перепутать, в маршрутах будет `undefined`. Лучше проверить это при старте (`app.hasDecorator('rooms')`) и упасть с понятной ошибкой, чем отдавать `500` на первом запросе.
- У `fp` есть метаданные: `name` (по нему работает `app.hasPlugin('store')` и `dependencies` других плагинов) и `fastify: '5.x'` (проверка версии).
- TypeScript про декораторы сам не знает. Тип расширяют через `declare module 'fastify' { interface FastifyInstance { rooms: RoomStore } }`.

## Небольшой пример
```ts
import fp from 'fastify-plugin';

export default fp<{ rooms?: RoomStore }>(
  async (app, opts) => {
    app.decorate('rooms', opts.rooms ?? new RoomStore());
  },
  { name: 'store', fastify: '5.x' },
);

// src/app.ts
app.register(storePlugin, { rooms: options.store });
app.register(roomsRoutes, { prefix: '/rooms' }); // внутри — app.rooms
```

## Почему это полезно
Так в Fastify устроено подключение БД, кэша и конфига: плагин `db` декорирует `app.db`, и все маршруты им пользуются. В S5 вместо `RoomStore` здесь окажется репозиторий поверх Postgres. Маршруты не изменятся, поменяется только плагин `store`. Это тот же принцип, что и DI-контейнер в NestJS (S8), только руками.

## Практика
Допиши `src/plugins/store.ts`: декораторы `rooms` и `users`, обёртка `fp` с именем `store`. Маршруты комнат и пользователей пусть берут хранилища из `app.rooms` и `app.users` и проверяют, что декоратор есть. В `buildApp` зарегистрируй `storePlugin` перед маршрутами.

## Что должно быть в коде
- [ ] `fp(async (app, opts) => { app.decorate(…) }, { name: 'store', fastify: '5.x' })`
- [ ] `declare module 'fastify'` с полями `rooms` и `users` (уже есть)
- [ ] в маршрутах — `app.rooms` / `app.users` и проверка `app.hasDecorator(…)` с ошибкой, где есть слово `store`
- [ ] `app.register(storePlugin, { rooms: options.store, users: options.users })` до маршрутов

## Правила поведения
- [ ] на голом `Fastify()` плагин `store` декорирует корень: `app.rooms` и `app.users` — переданные объекты
- [ ] без опций — новые пустые хранилища
- [ ] `app.hasPlugin('store') === true`
- [ ] `roomsRoutes` после `store`: комната, созданная через `POST`, видна в `app.rooms.list()`
- [ ] `roomsRoutes` без `store` — `ready()` падает с ошибкой, в тексте которой есть `store`
- [ ] `buildApp({ store, users })`: `app.rooms === store`, `app.users === users`, маршруты работают с ними

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 11 «Плагины, декораторы, инкапсуляция», упражнение 2. Ветки: `lesson-topic-11-exercise-02-decorate-store` (старт), `answer-topic-11-exercise-02-decorate-store` (решение).
