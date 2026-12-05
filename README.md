# Фабричные и асинхронные провайдеры

`useClass` и `useValue` закрывают простые случаи. Но соединение с БД нельзя создать через `new`: PGlite надо дождаться (`await db.waitReady`), прогнать миграции, а параметры взять из конфига. Для этого есть **фабрика** — функция, которую Nest вызовет один раз при старте.

## Что здесь важно понять

- `{ provide: DB, useFactory: () => ... }` — значение провайдера = то, что вернула фабрика.
- Фабрика может быть **async**: Nest дождётся промиса и только потом создаст тех, кто зависит от `DB`. Приложение не начнёт принимать запросы с недоготовой базой.
- `inject: [APP_CONFIG]` — список зависимостей фабрики. Nest достанет их из контейнера и передаст аргументами в том же порядке.
- Фабрика вызывается **один раз**: дальше `DB` — обычный синглтон, все репозитории получают одно соединение.
- Провайдеры удобно собрать в массив (`databaseProviders`) и разложить в модуле через `...`.

## Небольшой пример

```ts
export const cacheProviders: Provider[] = [
  {
    provide: CACHE,
    inject: [APP_CONFIG],
    useFactory: async (config: AppConfig) => {
      const cache = new Map<string, unknown>();
      await warmUp(cache, config.warmKeys);
      return cache;
    },
  },
];
```

Где-то в сервисе — просто `@Inject(CACHE) private readonly cache: Map<string, unknown>`. Как кэш создаётся, сервис не знает.

## Почему это полезно

В S5 ты писал `const db = await createDb(); const app = buildApp(db);` — порядок создания держал в голове ты. Здесь его держит контейнер: он видит, что `PgRoomsRepository` нужен `DB`, а `DB` нужен `APP_CONFIG`, и создаёт всё по порядку. А в тестах достаточно подменить один `APP_CONFIG` — фабрика сама засеет базу тестовыми данными. Именно так в Nest подключают БД, клиентов внешних API и всё, что требует `await` при старте.

## Практика

`createDb()` (PGlite + миграции), `ConfigModule` с `APP_CONFIG` и репозиторий `PgRoomsRepository` на сыром SQL уже есть. Напиши фабричный провайдер `DB`, который создаёт БД и засеивает в неё комнаты из конфига, и собери `RoomsModule`.

## Что должно быть

- [ ] `databaseProviders` — провайдер `DB` с `useFactory` и `inject: [APP_CONFIG]`
- [ ] фабрика вызывает `createDb()` и вставляет `config.seedRooms` параметризованным запросом
- [ ] `RoomsModule` импортирует `ConfigModule`
- [ ] в `providers`: `...databaseProviders` и `{ provide: ROOMS_REPOSITORY, useClass: PgRoomsRepository }`

## Правила поведения

- [ ] `app.get(DB)` — готовый `PGlite`, `SELECT 1` работает
- [ ] при старте `GET /rooms` отдаёт «Альфа», «Бета», «Гамма» из конфига по умолчанию
- [ ] с подменённым `APP_CONFIG` в базе только комнаты из подмены
- [ ] `app.get(ROOMS_REPOSITORY)` — экземпляр `PgRoomsRepository`
- [ ] `POST /rooms` → `201`, строка появляется в таблице `rooms`
- [ ] строка, вставленная через `app.get(DB)`, видна в `GET /rooms` — соединение одно

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/db/database.providers.ts`
- `src/rooms/rooms.module.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 39 «DI и IoC», упражнение 2. Ветки: `lesson-topic-39-exercise-02-factory-providers` (старт), `answer-topic-39-exercise-02-factory-providers` (решение).
