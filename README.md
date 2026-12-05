# Drizzle как модуль Nest

В S5 ты перевёл репозиторий на Drizzle и передавал клиента в `buildApp(db)`. В Nest база подключается **модулем**: он создаёт соединение, раздаёт его всем репозиториям и закрывает при остановке приложения. Именно так устроены `TypeOrmModule`, `MongooseModule` и десятки других интеграций.

## Что здесь важно понять

- **Динамический модуль** — статический метод (обычно `forRoot(options)`), который возвращает описание модуля: `{ module, providers, exports }`. Так модуль получает настройки: путь к базе, URL, флаги.
- `@Global()` (или `global: true` в динамическом модуле) делает экспорты доступными везде без `imports`. Используй только для настоящей инфраструктуры вроде БД и конфига — иначе зависимости модулей перестают быть видны.
- **Хуки жизненного цикла:** `OnModuleInit`, `OnApplicationBootstrap`, `OnApplicationShutdown`… Модуль может сам внедрить `DB` и закрыть его в `onApplicationShutdown()` — `app.close()` вызовет это автоматически.
- `app.enableShutdownHooks()` в `server.ts` связывает `SIGTERM` с тем же `app.close()` — graceful shutdown из S7 бесплатно.
- Репозитории ничего не знают про PGlite: они внедряют `DB` по токену и пишут запросы Drizzle.

## Небольшой пример

```ts
@Module({})
export class MailModule {
  static forRoot(options: { from: string }): DynamicModule {
    return {
      module: MailModule,
      providers: [{ provide: MAIL_OPTIONS, useValue: options }, MailService],
      exports: [MailService],
    };
  }
}

@Module({ imports: [MailModule.forRoot({ from: 'noreply@rooms.dev' })] })
export class AppModule {}
```

## Почему это полезно

Всё, что касается базы, лежит в одном месте: создание, миграции, закрытие. В тестах тот же модуль поднимается с базой в памяти, в превью — с папкой на диске (`DATA_DIR=./data npm run dev`), и ни один репозиторий при этом не меняется. А закрытие в `onApplicationShutdown` гарантирует, что данные PGlite будут сброшены на диск и тестовый процесс не повиснет на незакрытом соединении.

## Практика

Схема Drizzle, `createDb(dataDir?)` с миграциями и `RoomsRepository` готовы. Напиши `DatabaseModule`: глобальный, с `forRoot`, закрывающий базу при остановке.

## Что должно быть

- [ ] `DatabaseModule.forRoot(options)` возвращает `{ module, global: true, providers, exports: [DB] }`
- [ ] провайдер `DB` — фабрика `() => createDb(options.dataDir)`
- [ ] класс помечен `@Global()` и реализует `OnApplicationShutdown`
- [ ] `onApplicationShutdown` закрывает `db.$client`

## Правила поведения

- [ ] `forRoot()` возвращает глобальный модуль, который экспортирует `DB`
- [ ] `RoomsModule` без `imports` получает `DB`, `GET /rooms` → `200 []`
- [ ] `POST /rooms` → `201`, комната в базе
- [ ] повтор имени → `409`
- [ ] после `app.close()` клиент PGlite закрыт
- [ ] с `dataDir` комната видна после перезапуска приложения

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/db/database.module.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 43 «Drizzle в Nest, транзакции», упражнение 1. Ветки: `lesson-topic-43-exercise-01-database-module` (старт), `answer-topic-43-exercise-01-database-module` (решение).
