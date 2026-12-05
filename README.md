# Репозиторий как зависимость: buildApp({ roomsRepo })

## Что здесь важно понять
- Сейчас `buildApp(db)` сам создаёт `new RoomsRepository(db)`. Приложение знает и про PGlite, и про конкретный класс репозитория, а без настоящей базы его не запустить.
- **Внедрение зависимостей** (dependency injection) — простая идея: объект не создаёт то, от чего зависит, а получает это снаружи. `buildApp({ roomsRepo })` принимает готовый репозиторий, а кто его собрал — не его дело.
- Место, где всё собирается по-настоящему, называют **корнем сборки** (composition root). У нас это `server.ts`: `buildApp({ roomsRepo: new RoomsRepository(db) })`. Тесты собирают приложение по-своему.
- Приложению нужен **контракт**, а не класс: «объект с методами `list`, `findById`, `create`, `delete`». В TypeScript удобно вывести его из класса: `type RoomsRepo = Pick<RoomsRepository, 'list' | 'findById' | 'create' | 'delete'>`. Тип не разойдётся с реализацией, а подделка подойдёт по структуре — `implements` не нужен.
- С подделкой (fake) тест не тратит 0,7 секунды на запуск PGlite и легко воспроизводит то, что на настоящей базе устроить трудно: «база упала», «конфликт имени», «вернулся `null`».
- Подделки не заменяют тесты с настоящей базой: SQL проверяют на PGlite (как в прошлом упражнении), а HTTP-логику — на подделке.
- Это та же идея, что DI-контейнер в NestJS (S8), только руками и без декораторов.

## Небольшой пример
```ts
export interface AppDeps {
  roomsRepo: RoomsRepo;
}

export function buildApp(deps: AppDeps, options = {}) {
  const rooms = deps.roomsRepo;
  // …обработчики как раньше
}

// тест
const app = buildApp({
  roomsRepo: { ...fake, async list() { throw new Error('db down'); } },
});
```

## Почему это полезно
Код, который получает зависимости снаружи, проще тестировать и проще менять. Подменить хранилище, добавить кэш-обёртку над репозиторием или логирование запросов можно, не трогая обработчики. А ещё сигнатура `buildApp` честно показывает, от чего приложение зависит.

## Практика
Поменяй сигнатуру на `buildApp(deps: AppDeps, options)`. Объяви `RoomsRepo` рядом с классом и `AppDeps` в `src/app.ts`. Сборку перенеси в `server.ts`. Тесты в этом упражнении передают и подделку, и настоящий `RoomsRepository`.

## Что должно быть в коде
- [ ] `export type RoomsRepo = Pick<RoomsRepository, …>` в `src/rooms.repository.ts`
- [ ] `export interface AppDeps { roomsRepo: RoomsRepo }` и `buildApp(deps, options)`
- [ ] в `src/app.ts` нет ни `Db`, ни `new RoomsRepository`
- [ ] `server.ts` собирает настоящий репозиторий

## Правила поведения
- [ ] `GET /rooms` отдаёт то, что вернул репозиторий, а query приходит уже разобранным (числа, значения по умолчанию)
- [ ] `findById` вернул `null` → 404 `NOT_FOUND`
- [ ] `POST /rooms` передаёт тело в `create` → 201 с `Location`
- [ ] `create` бросил `conflict` → 409 `CONFLICT`
- [ ] обычная ошибка репозитория → 500 `INTERNAL` без её текста в ответе
- [ ] `DELETE`: `true` → 204, `false` → 404
- [ ] тот же `buildApp` работает с `RoomsRepository` на PGlite

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 23 «Где живёт SQL: репозиторий», упражнение 2. Ветки: `lesson-topic-23-exercise-02-inject-repository` (старт), `answer-topic-23-exercise-02-inject-repository` (решение).
