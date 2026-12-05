# Токены и кастомные провайдеры

`constructor(private readonly rooms: RoomsService)` работает, потому что `RoomsService` — класс, и Nest видит его тип в метаданных. А что делать, если зависимость — **интерфейс** (`RoomsRepository`) или просто объект (`{ now() }`)? Интерфейсов в JavaScript не существует: после компиляции от них ничего не остаётся. Тут нужны **токены**.

## Что здесь важно понять

- **Токен** — ключ, по которому контейнер ищет провайдер. Класс — тоже токен, просто неявный. Для интерфейсов заводят `Symbol('ROOMS_REPOSITORY')` или строку.
- **Внедрение по токену:** `@Inject(ROOMS_REPOSITORY) private readonly repo: RoomsRepository`. Тип здесь — только для редактора, ищет Nest по токену.
- **Кастомные провайдеры** в `providers: [...]` модуля:
  - `{ provide: TOKEN, useClass: SomeClass }` — Nest создаст экземпляр класса (и внедрит в него его зависимости);
  - `{ provide: TOKEN, useValue: obj }` — отдать готовый объект как есть.
- Интерфейсы в декорированном конструкторе импортируй как типы: `import { CLOCK, type Clock } from '../clock.ts'`.
- Сервис, который пишет `new InMemoryRoomsRepository()` или `new Date()` сам, **нельзя подменить** — в тестах придётся жить с настоящим хранилищем и настоящим временем.

## Небольшой пример

```ts
export const MAILER = Symbol('MAILER');

@Module({
  providers: [
    BookingsService,
    { provide: MAILER, useClass: ConsoleMailer },
  ],
})
export class BookingsModule {}

@Injectable()
export class BookingsService {
  constructor(@Inject(MAILER) private readonly mailer: Mailer) {}
}
```

Завтра `ConsoleMailer` меняется на `SmtpMailer` одной строкой в модуле — сервис об этом не узнает.

## Почему это полезно

В S5 ты вынес SQL в репозиторий и передавал его в `buildApp(db)` руками. Это и было внедрение зависимостей — просто ручное. Nest делает то же, но сам: собирает граф, создаёт объекты в нужном порядке, раздаёт синглтоны. А в тестах `Test.createTestingModule(...).overrideProvider(CLOCK).useValue(fixedClock)` подменяет любую зависимость, не трогая код приложения. «Сейчас 9 утра 4 декабря» — и тест про бронь на прошлое время становится детерминированным.

## Практика

Репозиторий в памяти (`rooms.repository.ts`) и часы (`clock.ts`) уже есть. Сейчас `RoomsService` создаёт их сам. Переведи его на внедрение по токенам и зарегистрируй провайдеры в `RoomsModule`. Тесты подменяют часы и репозиторий через `overrideProvider` — посмотри в `test/tokens.test.ts`, как это выглядит.

## Что должно быть

- [ ] `RoomsService` получает `ROOMS_REPOSITORY` и `CLOCK` через `@Inject(...)` в конструкторе
- [ ] `createdAt` берётся из `clock.now().toISOString()`
- [ ] в `RoomsModule`: `{ provide: ROOMS_REPOSITORY, useClass: InMemoryRoomsRepository }`
- [ ] в `RoomsModule`: `{ provide: CLOCK, useValue: systemClock }`

## Правила поведения

- [ ] `app.get(ROOMS_REPOSITORY)` — экземпляр `InMemoryRoomsRepository`
- [ ] `app.get(CLOCK).now()` возвращает `Date`
- [ ] `POST /rooms` → `201`, `createdAt` — текущее время
- [ ] с подменёнными часами `createdAt` = `2026-12-04T09:00:00.000Z`
- [ ] с подменённым репозиторием `GET /rooms` отдаёт данные фейка
- [ ] с подменённым репозиторием `POST /rooms` передаёт в него `{ name, capacity, createdAt }`

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/rooms/rooms.service.ts`
- `src/rooms/rooms.module.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 39 «DI и IoC», упражнение 1. Ветки: `lesson-topic-39-exercise-01-injection-tokens` (старт), `answer-topic-39-exercise-01-injection-tokens` (решение).
