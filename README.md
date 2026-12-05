# DTO брони: даты, массивы и свой валидатор

У брони правила интереснее, чем у комнаты: даты приходят строками, участников — список email, а главное правило вообще касается **двух полей сразу**: конец должен быть позже начала. Готового декоратора для этого нет, придётся написать свой.

## Что здесь важно понять

- В JSON нет типа «дата». `"2026-12-07T09:00:00Z"` — строка. `@Type(() => Date)` превращает её в `Date`, `@IsDate()` проверяет, что дата получилась (на `"завтра"` будет `Invalid Date` → `400`).
- Без трансформации сервис получит строку, и `dto.endsAt.getTime()` упадёт с `500`. Типы TypeScript тут не спасут: они в рантайме не проверяются.
- `{ each: true }` применяет правило к каждому элементу массива: `@IsEmail({}, { each: true })`. Размер — `@ArrayMaxSize(10)`.
- **Свой валидатор** — функция-декоратор, внутри `registerDecorator({ name, target, propertyName, constraints, validator })`. В `validate(value, args)` доступен весь объект (`args.object`), поэтому можно сравнить поле с соседним.
- `defaultMessage` задаёт текст ошибки, клиент увидит его в `message`.

## Небольшой пример

```ts
export function IsNotWeekend(options?: ValidationOptions) {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: 'isNotWeekend', target: target.constructor, propertyName, options,
      validator: {
        validate: (value: unknown) => value instanceof Date && ![0, 6].includes(value.getDay()),
        defaultMessage: (args) => `${args.property} must be a weekday`,
      },
    });
}
```

Декоратор вешается на поле как обычный: `@IsNotWeekend() startsAt: Date`.

## Почему это полезно

Правило «конец позже начала» можно проверить и в сервисе. Но тогда каждая точка входа (HTTP, импорт из CSV, админка) должна помнить о нём. В DTO оно описано рядом с полем, срабатывает до контроллера и отвечает в том же формате, что и остальные ошибки валидации. Свой декоратор можно переиспользовать: `@IsAfter('from')` пригодится в фильтрах отчётов.

Проверку «комната свободна» в DTO не делают: для неё нужна база. Это работа сервиса и транзакции (тема 6).

## Практика

Контроллер и сервис броней готовы. Напиши декоратор `@IsAfter` и опиши `CreateBookingDto`.

## Что должно быть

- [ ] `IsAfter(property)` через `registerDecorator`, сообщение `<поле> must be after <другое поле>`
- [ ] `roomId` — целое ≥ 1, `title` — строка 1..200
- [ ] `startsAt`, `endsAt` — `@Type(() => Date)` + `@IsDate()`, у `endsAt` ещё `@IsAfter('startsAt')`
- [ ] `attendees` — необязательный массив до 10 email

## Правила поведения

- [ ] корректная бронь → `201`, `durationMinutes` = 90 (сервис получил `Date`)
- [ ] с корректными `attendees` → `201`
- [ ] `endsAt` раньше `startsAt` → `400` с текстом `endsAt must be after startsAt`
- [ ] `endsAt` равен `startsAt` → `400`
- [ ] `startsAt: "завтра"` → `400`
- [ ] некорректный email или больше 10 участников → `400`
- [ ] пустой `title` или `roomId: "1"` → `400`
- [ ] `@IsAfter('from')` работает на любом классе через `validate()`

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/bookings/create-booking.dto.ts`
- `src/bookings/is-after.validator.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 40 «DTO и валидация», упражнение 3. Ветки: `lesson-topic-40-exercise-03-booking-dto` (старт), `answer-topic-40-exercise-03-booking-dto` (решение).
