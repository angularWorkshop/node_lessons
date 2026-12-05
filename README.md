# Классы ошибок и ответ клиенту

## Что здесь важно понять
- Ошибки бывают **ожидаемые** (комнаты нет, данные невалидны) и **неожиданные** (баг, упала база). Первые превращаются в понятный ответ клиенту, вторые — в 500 и запись в лог.
- Свой класс ошибки (`class NotFoundError extends AppError`) переносит смысл: машинный `code`, HTTP-`status`, человеческий `message`. По нему можно ветвиться через `instanceof`.
- `name` у наследника по умолчанию остаётся `'Error'`. Чтобы в логах было видно `NotFoundError`, задай `this.name = new.target.name`.
- С ES2022 у `Error` есть стандартное поле `cause`: `super(message, { cause })`. Исходную ошибку не теряют, её заворачивают.
- В JavaScript можно бросить что угодно: строку, `undefined`, объект. Код, который ловит ошибки, должен это переживать.
- Текст неожиданной ошибки **никогда** не уходит клиенту: там бывают SQL, пути к файлам и секреты.

## Небольшой пример
```ts
class ConflictError extends Error {
  readonly status = 409;
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = new.target.name;
  }
}

try {
  await insertBooking(data);
} catch (err) {
  throw new ConflictError('Room is already booked', { cause: err });
}
```
Клиент получит понятный конфликт, а в логе останется исходная ошибка базы в `cause`.

## Почему это полезно
API бронирований отвечает на сотни разных ситуаций. Если каждый обработчик сам решает, какой статус и текст вернуть, формат ошибок расползается, и фронтенду приходится разбирать каждый ответ по-своему. Одна функция `toErrorResponse` в одном месте даёт единый формат `{ error: { code, message, details? } }` для всего API.

Вторая причина — безопасность. Сообщение `relation "users" does not exist at /srv/app/db.ts:42` подсказывает атакующему структуру базы и сервера. Неожиданные ошибки клиент видит только как `Internal Server Error`.

## Практика
В `src/errors.ts` доведи классы ошибок (`name`, `cause`, `details`) и перепиши `toErrorResponse`, чтобы она принимала что угодно и не выдавала внутренности.

## Что должно быть в коде
- [ ] `AppError` с полями `code`, `status`, `details` и поддержкой `cause`
- [ ] `NotFoundError(resource, id)` и `ValidationError(message, details)` наследуют `AppError`
- [ ] `name` каждой ошибки равен имени класса
- [ ] `toErrorResponse(err: unknown)` возвращает `{ status, body: { error: { code, message, details? } } }`

## Правила поведения
- [ ] `new NotFoundError('Room', 42)` — это `NotFoundError`, `AppError` и `Error`, `name: 'NotFoundError'`, `code: 'NOT_FOUND'`, `status: 404`, `message: 'Room 42 not found'`, есть стек
- [ ] `ValidationError` — `name: 'ValidationError'`, `code: 'VALIDATION'`, `status: 400`, `details` сохраняются
- [ ] переданный `cause` доступен как `err.cause`
- [ ] `AppError` отдаётся со своими `status`, `code`, `message`
- [ ] `details` попадают в ответ, только если они есть
- [ ] обычный `Error` даёт `500` и `{ code: 'INTERNAL', message: 'Internal Server Error' }`, без текста исходной ошибки
- [ ] брошенные `'oops'`, `undefined` и `{ status: 404 }` тоже дают `500`

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 4 «Ошибки и завершение процесса», упражнение 1. Ветки: `lesson-topic-04-exercise-01-app-errors` (старт), `answer-topic-04-exercise-01-app-errors` (решение).
