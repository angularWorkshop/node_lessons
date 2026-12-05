# Exception filters: единый формат ошибок

В S3 ты делал `setErrorHandler`, чтобы любая ошибка уходила клиенту в одном формате. Встроенный формат Nest — `{ statusCode, message, error }`, и `message` бывает то строкой, то массивом. Клиенту фронтенда так неудобно. В Nest за превращение исключения в ответ отвечает **exception filter** — и его можно заменить своим.

## Что здесь важно понять

- **Фильтр** — класс с `@Catch(...)` и методом `catch(exception, host)`. `@Catch()` без аргументов ловит **всё**; `@Catch(HttpException)` — только HTTP-исключения.
- Ответ отправляется вручную: `host.switchToHttp().getResponse<FastifyReply>()` → `reply.status(...).send(...)`. У нас Fastify, поэтому API ответа — фастифаевский.
- `HttpException` знает свой статус (`getStatus()`) и тело (`getResponse()`). Встроенный `ValidationPipe` склеивает ошибки в строки вроде `"name must be longer than…"` — имя поля из них приходится угадывать. Поэтому в `app.factory.ts` у пайпа задан `exceptionFactory`: он бросает `ValidationFailedException` с исходными `ValidationError` (`property`, `constraints`, `children`), а фильтр строит из них `details` в формате курса — массив `{ field, message }`, как в S2–S3.
- **Доменные ошибки** (`RoomNameTakenError`) не наследуют `HttpException`: сервис не обязан знать про HTTP. Фильтр переводит их в ответ.
- Неизвестная ошибка — это баг. Клиенту — `500` и общее сообщение, подробности — только в лог. Текст исключения может содержать SQL, пути, секреты.
- Глобально фильтр подключается через `{ provide: APP_FILTER, useClass: ... }` — как `APP_GUARD`.

## Небольшой пример

```ts
@Catch(QueryFailedError)
export class UniqueViolationFilter implements ExceptionFilter {
  catch(error: QueryFailedError, host: ArgumentsHost) {
    host.switchToHttp().getResponse<FastifyReply>()
      .status(409)
      .send({ error: { code: 'CONFLICT', message: 'Такая запись уже есть' } });
  }
}
```

## Почему это полезно

Фронтенд пишет один обработчик ошибок: смотрит на `error.code` и показывает `error.message`, а для формы — `details`. Не нужно помнить, какой эндпоинт отвечает строкой, а какой массивом. А правило «не показывать внутренности» живёт в одном месте, и его невозможно забыть в новом контроллере.

## Практика

Контроллер с разными ошибками и класс `DomainError` готовы. Напиши `AllExceptionsFilter` и подключи его глобально.

## Что должно быть

- [ ] `@Catch()` без аргументов — ловит всё
- [ ] `DomainError` → его `status`, `code`, `message`
- [ ] `ValidationFailedException` → `400 VALIDATION`, `details` — плоский список `{ field, message }` (вложенные поля через точку)
- [ ] `HttpException` → код по статусу (`VALIDATION`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, иначе `HTTP_<status>`)
- [ ] остальное → `500 INTERNAL`, детали только в `console.error`
- [ ] в `AppModule` — `{ provide: APP_FILTER, useClass: AllExceptionsFilter }`

## Правила поведения

- [ ] `GET /rooms/99` → `404 { error: { code: "NOT_FOUND", message: "Комната 99 не найдена" } }`
- [ ] кривое тело `POST /rooms` → `400 VALIDATION`, `message` «Некорректные данные», в `details` объекты `{ field, message }` для каждого плохого поля (`name`, `capacity`, лишнее `color`)
- [ ] `GET /rooms/abc` → `400 VALIDATION` без `details`
- [ ] неизвестный маршрут → `404 NOT_FOUND` в том же формате
- [ ] повтор имени комнаты → `409 ROOM_NAME_TAKEN`
- [ ] `GET /boom` → `500 INTERNAL`, текст исходной ошибки в ответ не попадает

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/errors/all-exceptions.filter.ts`
- `src/app.module.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 42 «Filters, interceptors, pipes», упражнение 1. Ветки: `lesson-topic-42-exercise-01-exception-filter` (старт), `answer-topic-42-exercise-01-exception-filter` (решение).
