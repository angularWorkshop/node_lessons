# Скоупы провайдеров

До сих пор все провайдеры были синглтонами: один экземпляр на всё приложение. Это правильно по умолчанию — сервис создаётся один раз и быстро отвечает. Но иногда нужно состояние **одного запроса**: его id для логов, текущий пользователь, транзакция. Для этого у провайдера есть **скоуп**.

## Что здесь важно понять

- `Scope.DEFAULT` (синглтон) — по умолчанию. Состояние в полях живёт между запросами: счётчик, кэш, соединение с БД.
- `Scope.REQUEST` — новый экземпляр на **каждый HTTP-запрос**: `@Injectable({ scope: Scope.REQUEST })`. Внутри можно получить сам запрос: `@Inject(REQUEST) request: FastifyRequest`.
- `Scope.TRANSIENT` — новый экземпляр для каждого, кто его внедряет (встречается редко).
- Скоуп **всплывает вверх**: контроллер, внедривший REQUEST-провайдер, тоже становится REQUEST-скоупа — Nest пересоздаёт его на каждый запрос.
- Получить REQUEST-провайдер через `app.get()` нельзя — только `await app.resolve()`, и каждый вызов даёт новый экземпляр.
- Цена: создание объектов на каждый запрос. Не делай REQUEST-скоупом то, что может быть синглтоном.

## Небольшой пример

```ts
@Injectable({ scope: Scope.REQUEST })
export class CurrentLocale {
  readonly value: string;
  constructor(@Inject(REQUEST) req: FastifyRequest) {
    this.value = String(req.headers['accept-language'] ?? 'ru').slice(0, 2);
  }
}
```

Любой сервис, внедривший `CurrentLocale`, видит язык именно своего запроса, и не нужно протаскивать `req` через пять вызовов.

## Почему это полезно

В S3 ты вешал request-id через хук `onRequest` и клал его в `request`. Работает, но достать его можно только там, где под рукой `request`. REQUEST-провайдер даёт тот же контекст любому классу через DI. А понимание скоупов спасает от тяжёлой ошибки: если сложить данные пользователя в поле **синглтона**, следующий запрос увидит чужие данные.

## Практика

Синглтон `RequestCounter` уже есть. Сделай `RequestContext` REQUEST-скоупа, который берёт id из заголовка `x-request-id` или генерирует свой, и контроллер `GET /whoami`, который показывает оба провайдера в работе.

## Что должно быть

- [ ] `RequestContext` с `@Injectable({ scope: Scope.REQUEST })`
- [ ] в конструкторе — `@Inject(REQUEST)` и разбор заголовка `x-request-id`; без заголовка — `req-<instanceId>`
- [ ] `WhoamiController` внедряет `RequestContext` и `RequestCounter`
- [ ] `GET /whoami` → `{ requestId, instanceId, count }`, где `count = counter.next()`

## Правила поведения

- [ ] у `RequestContext` скоуп `Scope.REQUEST`
- [ ] с заголовком `x-request-id: abc-123` ответ содержит `requestId: "abc-123"`
- [ ] без заголовка `requestId` вида `req-N`, у двух запросов разный
- [ ] `instanceId` растёт от запроса к запросу — экземпляр новый
- [ ] `app.resolve(RequestContext)` даёт разные экземпляры, `app.get(RequestContext)` бросает ошибку
- [ ] `count` у трёх запросов подряд: 1, 2, 3 — счётчик общий

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/request-context.ts`
- `src/whoami.controller.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 39 «DI и IoC», упражнение 3. Ветки: `lesson-topic-39-exercise-03-provider-scopes` (старт), `answer-topic-39-exercise-03-provider-scopes` (решение).
