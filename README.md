# Миграции Drizzle вместо своего раннера

## Что здесь важно понять
- Схема теперь живёт в двух местах: в `src/schema.ts` и в SQL-файлах `migrations/`. Держать их в синхроне руками неудобно. **drizzle-kit** делает это сам: сравнивает схему в коде с последним снимком и генерирует SQL-миграцию с разницей.
- Сгенерированное лежит в `drizzle/`: файлы `0000_init.sql`, `0001_no_overlap.sql` и папка `meta/` (`_journal.json` — список миграций по порядку, `*_snapshot.json` — снимки схемы для следующего сравнения). Всё это коммитится в репо, как обычные миграции.
- Применяет их функция `migrate(orm, { migrationsFolder })` из `drizzle-orm/pglite/migrator`. Она делает то же, что твой раннер из topic-22: ведёт журнал (таблица `drizzle.__drizzle_migrations` с хэшем файла), применяет только новые и выполняет их в транзакции. Разделитель `--> statement-breakpoint` режет файл на отдельные команды.
- То, что drizzle-kit описать не умеет (`EXCLUDE`, триггеры, `CREATE EXTENSION`), пишется в **custom-миграции**: `drizzle-kit generate --custom` создаёт пустой файл в общей последовательности, и ты кладёшь туда свой SQL. Так появился `0001_no_overlap.sql`.
- В этом репо drizzle-kit **не входит в зависимости**: миграции уже сгенерированы и лежат в `drizzle/`, а приложению для их применения хватает `drizzle-orm`. Как их сгенерировать, написано в `drizzle.config.ts`. Генерация — шаг разработчика, а не запуска приложения.
- Переход на новый раннер у живой базы требует отдельного шага: таблицы уже есть, а журнала Drizzle нет. Обычно первую миграцию отмечают применённой без выполнения (baseline). У нас базы одноразовые, поэтому просто переключаемся.

## Небольшой пример
```ts
import { migrate } from 'drizzle-orm/pglite/migrator';

export async function createDb(options: { dataDir?: string } = {}) {
  const db = new PGlite({ dataDir: options.dataDir, extensions: { btree_gist } });
  await db.waitReady;
  await migrate(createOrm(db), { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
}
```
`MIGRATIONS_FOLDER` — абсолютный путь через `fileURLToPath(new URL('../drizzle/', import.meta.url))`, чтобы не зависеть от текущей папки процесса.

## Почему это полезно
Один источник правды для схемы: правишь `src/schema.ts`, генерируешь миграцию, смотришь её глазами и коммитишь. Ревьюер видит и изменение кода, и точный SQL, который выполнится в проде. Свой раннер был полезен, чтобы понять, что происходит внутри. Дальше удобнее готовый.

## Практика
Папка `drizzle/` и `drizzle.config.ts` уже в репо. Переключи `createDb` в `src/db.ts` на `migrate()` из Drizzle, а свой раннер (`src/migrate.ts`) и папку `migrations/` удали — они больше не нужны.

## Что должно быть в коде
- [ ] `createDb` вызывает `migrate(createOrm(db), { migrationsFolder })` с абсолютным путём к `drizzle/`
- [ ] своего раннера и `schema_migrations` больше нет

## Правила поведения
- [ ] после `createDb` в `drizzle.__drizzle_migrations` две записи
- [ ] таблицы `schema_migrations` нет
- [ ] повторный `migrate()` ничего не применяет и не падает
- [ ] база на диске: второй `createDb` не падает, данные на месте
- [ ] колонки всех таблиц совпадают со `src/schema.ts`
- [ ] `EXCLUDE` из custom-миграции работает: пересечение → `23P01`, встык — можно
- [ ] приложение работает: комнаты, брони, 409 на пересечение

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 26 «Drizzle ORM», упражнение 3. Ветки: `lesson-topic-26-exercise-03-drizzle-migrations` (старт), `answer-topic-26-exercise-03-drizzle-migrations` (решение).
