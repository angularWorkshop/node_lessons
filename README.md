# DTO и ValidationPipe

В S3 ты описывал тело запроса JSON Schema, и Fastify отвечал `400` на кривые данные. В Nest принято другое: форма данных описывается **классом** — DTO (Data Transfer Object), а правила — декораторами `class-validator`. Проверяет всё **ValidationPipe**.

## Что здесь важно понять

- **DTO** — обычный класс с полями: `name: string`, `capacity: number`. Он же служит типом параметра `@Body() dto: CreateRoomDto`.
- Правила вешаются на поля: `@IsString()`, `@Length(1, 100)`, `@IsInt()`, `@Min(1)`, `@IsOptional()`… Неверное поле — сообщение в ответе.
- **ValidationPipe** включается глобально в `configureApp`: `app.useGlobalPipes(new ValidationPipe({...}))`. Он берёт тип параметра из тех же метаданных, превращает JSON в экземпляр DTO и прогоняет проверки.
- Опции, которые стоит включать всегда:
  - `whitelist: true` — выкидывать поля без декораторов;
  - `forbidNonWhitelisted: true` — вместо тихого выкидывания отвечать `400` («property isAdmin should not exist»);
  - `transform: true` — в обработчик попадает экземпляр класса, а не сырой объект.
- DTO в контроллер импортируй **как значение**, не `import type`: иначе в рантайме класса нет, и пайп молча пропустит всё.

## Небольшой пример

```ts
export class CreateUserDto {
  @IsEmail()
  email: string;

  @IsString()
  @Length(8, 72)
  password: string;
}

@Post()
register(@Body() dto: CreateUserDto) { ... }
```

`{ "email": "nope" }` получит `400` и `message: ["email must be an email", "password must be longer than or equal to 8 characters", ...]`. Контроллер даже не вызовется.

## Почему это полезно

Один класс — и тип для TypeScript, и правила проверки, и (в теме 7) схема для Swagger. Не нужно держать в синхроне интерфейс и JSON Schema. `forbidNonWhitelisted` закрывает целую категорию дыр: `{ "role": "admin" }` в регистрации будет отклонён и не попадёт в базу, даже если сервис сохраняет тело целиком.

## Практика

Контроллер и сервис комнат готовы. Опиши правила в `CreateRoomDto` и включи глобальный `ValidationPipe` в `src/app.factory.ts`.

## Что должно быть

- [ ] `name` — `@IsString()` и `@Length(1, 100)`
- [ ] `capacity` — `@IsInt()`, `@Min(1)`, `@Max(100)`
- [ ] `floor` — `@IsOptional()`, `@IsInt()`, `@Min(0)`
- [ ] в `configureApp` — `ValidationPipe` с `whitelist`, `forbidNonWhitelisted`, `transform`

## Правила поведения

- [ ] `{ name: "Альфа", capacity: 6 }` → `201`
- [ ] с `floor: 3` → `201`, `floor` в ответе
- [ ] без `name` → `400`, в сообщениях есть `name`
- [ ] `name` длиннее 100 символов → `400`
- [ ] `capacity: 0` → `400`
- [ ] `capacity: "5"` (строка) → `400`
- [ ] лишнее поле `isAdmin` → `400` с текстом `property isAdmin should not exist`
- [ ] `floor: -1` → `400`

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/app.factory.ts`
- `src/rooms/create-room.dto.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 40 «DTO и валидация», упражнение 1. Ветки: `lesson-topic-40-exercise-01-validation-pipe` (старт), `answer-topic-40-exercise-01-validation-pipe` (решение).
