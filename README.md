# Upsert и DELETE … RETURNING

## Что здесь важно понять
- **Upsert** — «вставь, а если уже есть, обнови». В JS это выглядело бы как «найти по имени, потом либо создать, либо обновить». Это два запроса, и между ними может влезть параллельный запрос: оба не найдут комнату, оба вставят, один упадёт на `UNIQUE`.
- В Postgres upsert делается одним атомарным запросом: `INSERT … ON CONFLICT (name) DO UPDATE SET …`. Работает он только с колонкой, на которой есть `UNIQUE` или первичный ключ: по ней база понимает, что такое «уже есть».
- В `DO UPDATE` доступна псевдотаблица `EXCLUDED` — строка, которую пытались вставить: `SET capacity = EXCLUDED.capacity`. Обращение к имени таблицы (`rooms.capacity`) даёт старое значение.
- Чтобы узнать, была ли вставка, есть известный приём `RETURNING …, (xmax = 0) AS created`. Системная колонка `xmax` равна 0 у только что вставленной версии строки. Это деталь реализации Postgres, но широко используемая. Альтернатива — сравнить время создания или сделать два запроса в транзакции.
- `ON CONFLICT DO UPDATE` расходует значение identity даже при обновлении: следующий новый `id` может оказаться с «дыркой». Дыры в `id` — нормально, на непрерывность ключей полагаться нельзя.
- `DELETE … RETURNING` возвращает удалённые строки. Пусто — значит, удалять было нечего, отдаём `null` (в API это 404).

## Небольшой пример
```sql
INSERT INTO tags (label, score) VALUES ($1, $2)
ON CONFLICT (label) DO UPDATE SET score = EXCLUDED.score
RETURNING id, label, score, (xmax = 0) AS created;
```

## Почему это полезно
`PUT /rooms/by-name/Альфа`, синхронизация справочников, импорт из внешней системы — всё это upsert. Одним запросом он работает без гонок и вдвое быстрее, чем «прочитать и решить». `RETURNING` в `DELETE` позволяет вернуть клиенту то, что удалено, или записать это в журнал без лишнего `SELECT`.

## Практика
Допиши в `src/rooms.ts` функции `upsertRoom` (замена как у `PUT`: не переданный `equipment` становится `[]`) и `deleteRoom`. Посмотри на `xmax` сам: `npm run dev -- "INSERT INTO rooms (name, capacity) VALUES ('Альфа', 9) ON CONFLICT (name) DO UPDATE SET capacity = EXCLUDED.capacity RETURNING *, xmax"`.

## Что должно быть в коде
- [ ] `upsertRoom(db, input)` — один `INSERT … ON CONFLICT (name) DO UPDATE … RETURNING`, ответ `{ room, created }`
- [ ] `deleteRoom(db, id)` — один `DELETE … RETURNING`, результат — комната или `null`

## Правила поведения
- [ ] новое имя — `created: true`, комната с новым `id`
- [ ] то же имя — `created: false`, `id` прежний, `capacity` и `equipment` заменены
- [ ] три upsert'а одного имени оставляют одну строку с последней вместимостью
- [ ] без `equipment` — `[]`, в том числе при замене
- [ ] `deleteRoom` возвращает удалённую комнату
- [ ] после удаления `getRoom` даёт `null`, другие комнаты на месте
- [ ] повторное удаление и несуществующий `id` — `null`

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # демо из src/
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 16 «CRUD на SQL», упражнение 3. Ветки: `lesson-topic-16-exercise-03-upsert-delete` (старт), `answer-topic-16-exercise-03-upsert-delete` (решение).
