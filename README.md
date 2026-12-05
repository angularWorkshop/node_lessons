# Конфиг: @nestjs/config и валидация окружения

В S1 и S7 ты писал конфиг-модуль руками: прочитать `process.env`, превратить строки в числа, упасть при старте, если чего-то не хватает. В Nest для этого есть `@nestjs/config`. Он читает `.env` и окружение, а правила проверки можно описать тем же `class-validator`, что и DTO.

## Что здесь важно понять

- `ConfigModule.forRoot({ isGlobal: true, validate })` — читает `.env` и `process.env` (окружение главнее файла), прогоняет через `validate` и раздаёт `ConfigService` всем модулям.
- `validate(raw)` получает **строки**. Класс с `@Type(() => Number)` и проверками превращает их в типизированный объект; ошибка — исключение, и приложение **не стартует**. Лучше упасть сразу, чем в три часа ночи на первой брони.
- `ConfigService<Env, true>` + `get('KEY', { infer: true })` — типобезопасное чтение: опечатка в имени ключа не скомпилируется.
- Модули, которым настройки нужны при создании, подключаются **асинхронно**: `JwtModule.registerAsync({ inject: [ConfigService], useFactory })`. Это та же фабрика с `inject`, что ты писал в теме 2.
- `.env` не коммитят — в репозитории лежит `.env.example` с перечнем переменных.

## Небольшой пример

```ts
@Injectable()
export class MailerService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  send(to: string) {
    const from = this.config.get('MAIL_FROM', { infer: true });
    ...
  }
}
```

## Почему это полезно

12-factor из S7: один и тот же код работает в тестах, в превью и в проде, меняется только окружение. Секрет JWT больше не зашит в исходник — его не утащат вместе с репозиторием. Значения проверены и приведены к типам один раз, при старте, поэтому в сервисе `BOOKING_MAX_HOURS` — уже число, а не строка `"4"`.

Тонкость: `forRoot` читает окружение в момент импорта модуля. Поэтому тесты сначала задают `process.env`, а потом импортируют `app.module.ts` — посмотри в `test/config.test.ts`.

## Практика

Контроллер с лимитом длительности брони и выдачей токена готов, он читает `ConfigService`. Опиши правила окружения и подключи `ConfigModule` и `JwtModule.registerAsync`. Для `npm run dev` скопируй `.env.example` в `.env`.

## Что должно быть

- [ ] класс `Env`: `JWT_SECRET` (строка ≥ 16), `PORT` (1..65535, по умолчанию 3000), `BOOKING_MAX_HOURS` (1..24, по умолчанию 4)
- [ ] `validateEnv` — `plainToInstance` + `validateSync`, при ошибке бросает исключение с именами переменных
- [ ] `ConfigModule.forRoot({ isGlobal: true, validate: validateEnv })`
- [ ] `JwtModule.registerAsync` берёт секрет из `ConfigService`

## Правила поведения

- [ ] `validateEnv` превращает строки в числа и подставляет значения по умолчанию
- [ ] без `JWT_SECRET` или с коротким секретом — ошибка с именем переменной
- [ ] `BOOKING_MAX_HOURS` = `abc` или `25` — ошибка
- [ ] без `JWT_SECRET` приложение не стартует
- [ ] при `BOOKING_MAX_HOURS=2`: `/config/public` → `{ maxBookingHours: 2 }`, бронь на 2 ч → `201`, на 3 ч → `400`
- [ ] токен из `GET /token` проверяется секретом из окружения

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/config/env.validation.ts`
- `src/app.module.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 44 «Конфиг и Swagger», упражнение 1. Ветки: `lesson-topic-44-exercise-01-config-module` (старт), `answer-topic-44-exercise-01-config-module` (решение).
