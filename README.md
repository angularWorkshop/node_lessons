# Interceptors: код вокруг обработчика

В S3 ты вешал хуки `onRequest` и `onResponse`, чтобы выдать request-id и замерить время. В Nest для логики «до и после обработчика» есть **interceptor**. Он оборачивает вызов контроллера целиком, как middleware, но знает, какой обработчик вызывается, и видит его результат.

## Что здесь важно понять

- Interceptor реализует `NestInterceptor` и метод `intercept(context, next)`.
- Всё, что написано **до** `next.handle()`, выполняется перед обработчиком. `next.handle()` возвращает `Observable` (RxJS) с результатом обработчика — через `.pipe(...)` пишется то, что **после**.
- Главные операторы RxJS тут: `tap` (посмотреть результат, ничего не меняя), `map` (подменить результат), `catchError` (увидеть ошибку). Из `catchError` ошибку надо пробросить дальше: `return throwError(() => error)`, иначе фильтр её не получит.
- Порядок в конвейере Nest: middleware → **guards** → **interceptors (до)** → **pipes** → обработчик → **interceptors (после)** → **exception filters**.
- Глобально — `{ provide: APP_INTERCEPTOR, useClass: ... }`, точечно — `@UseInterceptors(...)`.

## Небольшой пример

```ts
@Injectable()
export class WrapInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(map((data) => ({ data })));
  }
}
```

Любой ответ превратится в `{ "data": ... }` — контроллеры об этом не знают.

## Почему это полезно

Сквозную логику (логи, метрики, тайминг, кэш, обёртку ответа) пишешь один раз, и контроллеры ею не засоряются. В отличие от хука Fastify, interceptor работает через DI: журнал, метрики или логгер он получает конструктором, и в тесте их легко подменить. Здесь журнал — провайдер `REQUEST_LOG` (обычный массив), поэтому тест просто читает его через `app.get(REQUEST_LOG)`.

## Практика

Контроллер и провайдер `REQUEST_LOG` готовы. Напиши `LoggingInterceptor`: request-id, время ответа, запись в журнал — и для успешных запросов, и для ошибок.

## Что должно быть

- [ ] interceptor внедряет `REQUEST_LOG` через `@Inject`
- [ ] до обработчика: `x-request-id` из запроса или `randomUUID()`, заголовок ставится в ответ
- [ ] после: `tap` пишет `{ method, url, statusCode, requestId, ms }` и ставит `x-response-time`
- [ ] `catchError` пишет запись со статусом ошибки и пробрасывает её дальше
- [ ] в `AppModule` — `{ provide: APP_INTERCEPTOR, useClass: LoggingInterceptor }`

## Правила поведения

- [ ] без `x-request-id` в ответе приходит UUID
- [ ] с `x-request-id: req-42` в ответе тот же id
- [ ] `x-response-time` — число
- [ ] `x-request-id` есть и в ответе `404`
- [ ] `GET` и `POST` попадают в журнал со статусами `200` и `201`
- [ ] ошибка попадает в журнал со статусом `404`, а клиент получает обычный ответ с ошибкой

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/logging/logging.interceptor.ts`
- `src/app.module.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 42 «Filters, interceptors, pipes», упражнение 2. Ветки: `lesson-topic-42-exercise-02-logging-interceptor` (старт), `answer-topic-42-exercise-02-logging-interceptor` (решение).
