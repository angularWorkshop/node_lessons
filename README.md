# Финальный проект на NestJS: API бронирования переговорок

Это последнее упражнение курса, и здесь нет готового каркаса по темам. Есть пустой Nest-проект на Fastify-адаптере, `CONTRACT.md` и зачётный тест-сьют. Нужно с нуля собрать API, которое растило весь курс: пользователи, комнаты, брони. Тот же проект можно сделать на Fastify (предыдущее упражнение). Контракт и тесты у обоих вариантов одни и те же, выбери один.

## Что здесь важно понять

- **ТЗ — это `CONTRACT.md`.** Сьют проверяет только HTTP-поведение через `inject()`: статусы, тела, формат ошибок, порядок проверок. Модули, провайдеры и DTO он не видит.
- **Точка входа фиксирована:** `buildApp(options)` из `src/app.ts` возвращает `NestFastifyApplication` после `init()` и `ready()`, без `listen()`. Настройки попадают в `AppModule.forRoot(options)`. `close()` закрывает и базу (`OnApplicationShutdown`).
- **Порядок 401 → 403 → 400 Nest даёт сам:** guards выполняются раньше пайпов. Нужны два глобальных guard'а (`APP_GUARD`) в правильном порядке: сначала токен, потом роль (S8, topic-41).
- **Формат ошибок — один фильтр `@Catch()` на всё** (topic-42). Сюда же приходят ошибки Fastify до обработчика: битый JSON прилетит не как `HttpException`, а как ошибка со `statusCode: 400`.
- **Пересечения броней ловит база:** `btree_gist`, `EXCLUDE`, `23P01` → `409`; создание брони — в `db.transaction` (topic-43).
- **Пагинация keyset, не `OFFSET`:** курсор `(startsAt, id)`, `limit + 1`; query-DTO с `@Type(() => Number)` (topic-40).
- **OpenAPI:** `SwaggerModule.createDocument` и маршрут `GET /openapi.json`. Swagger UI не обязателен: для `SwaggerModule.setup` на Fastify нужен `@fastify/static` (topic-44).

## Небольшой пример

```ts
@Module({})
export class AppModule {
  static forRoot(options: AppOptions): DynamicModule {
    return {
      module: AppModule,
      imports: [DatabaseModule.forRoot({ dataDir: options.dataDir }), JwtModule.register({ global: true, secret: … }), RoomsModule, BookingsModule],
      providers: [
        { provide: APP_OPTIONS, useValue: options },
        { provide: APP_GUARD, useClass: AuthGuard },   // 401
        { provide: APP_GUARD, useClass: RolesGuard },  // 403
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
      ],
    };
  }
}
```

## Почему это полезно

На работе задача приходит так же: контракт API, который уже согласован с фронтендом, и автотесты команды. Внутри всё решаешь сам. Nest здесь удобен тем, что большую часть ручной работы из S2–S7 он берёт на себя. Посмотри, что осталось на тебе.

## Практика

1. Прочитай `CONTRACT.md` и `TODO` в `src/app.module.ts` и `src/app.ts`.
2. Начни с `DatabaseModule` и фильтра ошибок. После них заработают первые тесты `01-basics`.
3. Дальше иди по файлам сьюта: `02-auth` → `03-rooms` → `04-bookings` → `05-pagination` → `06-persistence`.
4. `npm run dev` поднимает сервер на `:3000` для ручной проверки.

## Что должно быть в коде

- `src/app.ts`: `buildApp(options)`, сигнатуру не меняй; глобальный `ValidationPipe` с `whitelist`, `forbidNonWhitelisted` и `transform`;
- `migrations/*.sql` с `EXCLUDE`, схема Drizzle, `DatabaseModule`;
- `AuthGuard`, `RolesGuard`, `@Public()`, `@Roles()`, `@CurrentUser()`; scrypt и `@nestjs/jwt`;
- DTO на `class-validator` для тел и query; `ParseIntPipe` для `:id`.

## Правила поведения

Критерии зачёта (сьют, 37 проверок):

- [ ] `/health`, `404` в едином формате на неизвестный маршрут и метод, `400` на битый JSON, `/openapi.json`
- [ ] регистрация (`201`, без хеша, email в нижнем регистре, `409`), вход (`401` без подсказки), `/auth/me`
- [ ] комнаты: `401` / `403` раньше `400`, валидация и лишние поля, `409` на имя, `404`, `400` на `/rooms/abc`, удаление с каскадом
- [ ] брони: `400` / `404` / `409`, соседние интервалы, ровно одна из параллельных броней, отмена автором, чужим и админом
- [ ] keyset-пагинация, стабильная при вставке; фильтры `roomId`, `from`, `to`; `400` на плохие параметры
- [ ] данные, пароли и админ переживают перезапуск с тем же `dataDir`

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 46 «Финальный проект: API бронирования переговорок», упражнение 2. Ветки: `lesson-topic-46-exercise-02-final-nestjs` (старт), `answer-topic-46-exercise-02-final-nestjs` (решение).
