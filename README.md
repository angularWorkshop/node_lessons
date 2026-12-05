# Глобальный guard, @Public() и @CurrentUser()

`@UseGuards(AuthGuard)` на каждом контроллере — это опять «не забудь в двадцати местах». Безопаснее наоборот: **закрыть всё по умолчанию** и явно открыть пару маршрутов — логин и health-check. Заодно избавимся от `@Req() request` в обработчиках: пользователя будем получать своим декоратором параметра.

## Что здесь важно понять

- Глобальный guard регистрируется как провайдер с особым токеном: `{ provide: APP_GUARD, useClass: AuthGuard }`. Так он работает через DI (может внедрять `JwtService`, `Reflector`) и защищает маршруты **всех** модулей.
- Открытые маршруты помечаются метаданными: `SetMetadata(IS_PUBLIC_KEY, true)`, обёрнутым в короткий `@Public()`. Guard первым делом смотрит на эту метку и, если она есть, пропускает запрос.
- **Декоратор параметра** создаётся `createParamDecorator((data, context) => ...)`: что вернула функция, то и попадёт в аргумент обработчика. `@CurrentUser() user: AuthUser` читается лучше, чем `@Req() req` и `req.user`.
- Проверка владения (автор или админ) — это уже бизнес-правило, ей место в сервисе: guard не знает, чья бронь `17`.

## Небольшой пример

```ts
export const ClientIp = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<FastifyRequest>().ip,
);

@Post('feedback')
send(@ClientIp() ip: string, @Body() dto: FeedbackDto) { ... }
```

## Почему это полезно

Новый контроллер, который кто-то добавит через полгода, будет защищён автоматически — даже если автор не знает про авторизацию. Ошибка «забыл повесить guard» превращается в безопасную ошибку «забыл `@Public()`»: маршрут просто вернёт `401`, и это сразу заметно. Так устроено большинство боевых Nest-проектов, включая бэкенд платформы, на которой ты учишься.

Есть и `app.useGlobalGuards(new AuthGuard(...))`, но там зависимости придётся создавать руками — DI не работает. `APP_GUARD` лучше.

## Практика

Логин, `BookingsService` с проверкой владельца и контроллер броней (без `@UseGuards`!) готовы. Сделай `AuthGuard` глобальным, научи его пропускать `@Public()` и напиши `@CurrentUser()`.

## Что должно быть

- [ ] `Public = () => SetMetadata(IS_PUBLIC_KEY, true)`
- [ ] `CurrentUser` через `createParamDecorator`, возвращает `request.user`
- [ ] `AuthGuard` внедряет `Reflector` и пропускает маршруты с меткой `IS_PUBLIC_KEY` (метод или класс)
- [ ] в `AppModule` — `{ provide: APP_GUARD, useClass: AuthGuard }`

## Правила поведения

- [ ] `GET /health` и `POST /auth/login` работают без токена
- [ ] `GET /bookings/mine` без токена → `401`
- [ ] `GET /auth/me` → пользователь из токена
- [ ] `POST /bookings` → `201`, `userId` из токена
- [ ] `GET /bookings/mine` показывает только свои брони
- [ ] чужую бронь отменить → `403`, свою → `204`
- [ ] админ отменяет чужую бронь → `204`

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/auth/public.decorator.ts`
- `src/auth/current-user.decorator.ts`
- `src/auth/auth.guard.ts`
- `src/app.module.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 41 «Guards и JWT», упражнение 3. Ветки: `lesson-topic-41-exercise-03-global-guard` (старт), `answer-topic-41-exercise-03-global-guard` (решение).
