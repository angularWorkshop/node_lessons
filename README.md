# Guards: аутентификация по JWT

В S6 ты выдавал JWT при логине и проверял его в хуке `preHandler`. В Nest для решения «пускать запрос дальше или нет» есть отдельная роль — **guard**. Это класс с методом `canActivate`, который выполняется до пайпов и контроллера.

## Что здесь важно понять

- **Guard** реализует `CanActivate`: вернул `true` — запрос идёт дальше, бросил `UnauthorizedException` — клиент получит `401`.
- Подключается декоратором: `@UseGuards(AuthGuard)` на метод или на весь контроллер.
- Запрос достаётся через `ExecutionContext`: `context.switchToHttp().getRequest()`. Так один guard работает и для HTTP, и (в других адаптерах) для WebSocket.
- Guard — провайдер: внедряет зависимости через конструктор, как сервис. Здесь — `JwtService` из `@nestjs/jwt`.
- `JwtModule.register({ secret, signOptions: { expiresIn: '15m' } })` настраивает подпись. `signAsync(payload)` выпускает токен, `verifyAsync(token)` проверяет подпись и срок и **бросает** исключение на подделке или просрочке.
- Результат проверки кладут в `request.user` — дальше его читает контроллер.

## Небольшой пример

```ts
@Injectable()
export class ApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    if (request.headers['x-api-key'] !== 'secret') {
      throw new UnauthorizedException('Нужен ключ');
    }
    return true;
  }
}

@Get('reports')
@UseGuards(ApiKeyGuard)
reports() { ... }
```

## Почему это полезно

Проверка доступа отделена от бизнес-логики: обработчик `me()` даже не знает, что такое JWT, — он просто читает `request.user`. Guard навешивается одной строкой на любой маршрут, а не копируется в каждый обработчик. И порядок гарантирован: guard срабатывает раньше валидации тела, поэтому анонимный клиент не узнает даже, какие поля ждёт API.

Пароли хранятся как в S6: `scrypt` с солью, строка `scrypt:N:r:p:соль:хэш`, сравнение через `timingSafeEqual` (готово в `UsersService`).

## Практика

`UsersService` (три пользователя), `JwtModule`, `AuthController` с `POST /auth/login` и `GET /auth/me` уже есть. Напиши логин в `AuthService` и guard, который проверяет токен.

Пользователи: `admin@example.com / admin-pass` (admin), `anna@example.com / anna-pass`, `boris@example.com / boris-pass`.

## Что должно быть

- [ ] `AuthService.login` проверяет пароль и выпускает токен с `{ sub, email, role }`
- [ ] на неизвестный email и неверный пароль — одинаковый `UnauthorizedException`
- [ ] `AuthGuard` разбирает `Authorization: Bearer <token>` и вызывает `verifyAsync`
- [ ] при успехе `request.user = { id, email, role }`

## Правила поведения

- [ ] верный логин → `200 { accessToken }`, токен из трёх частей
- [ ] в токене `sub`, `email`, `role`, срок жизни — 15 минут
- [ ] неверный пароль и неизвестный email → `401` с одинаковым сообщением
- [ ] `GET /auth/me` без заголовка → `401`
- [ ] мусор вместо токена или схема не `Bearer` → `401`
- [ ] токен, подписанный чужим секретом → `401`
- [ ] просроченный токен → `401`
- [ ] валидный токен → `200 { id, email, role }`

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/auth/auth.service.ts`
- `src/auth/auth.guard.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 41 «Guards и JWT», упражнение 1. Ветки: `lesson-topic-41-exercise-01-jwt-guard` (старт), `answer-topic-41-exercise-01-jwt-guard` (решение).
