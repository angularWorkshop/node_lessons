# Модули: делим приложение на фичи

Пока всё лежит в `AppModule`, это терпимо. Но у бронирования будут комнаты, брони, пользователи, авторизация, статистика — и корневой модуль превратится в список из сорока классов. Nest предлагает резать приложение на **фиче-модули**: каждый владеет своими контроллерами и сервисами и сам решает, что показать наружу.

## Что здесь важно понять

- **Фиче-модуль** — `@Module` с `controllers` и `providers` одной области: `RoomsModule`, `BookingsModule`…
- Провайдеры модуля по умолчанию **приватные**. Чтобы другой модуль мог внедрить `RoomsService`, его нужно указать в `exports`.
- Чтобы пользоваться экспортом, модуль-потребитель пишет `imports: [RoomsModule]`. Это как `import` в TypeScript, только для DI-контейнера.
- **Не объявляй чужой сервис заново** в своих `providers`: Nest создаст второй экземпляр со своим пустым состоянием — классическая ошибка «данные куда-то пропали».
- `AppModule` в нормальном проекте почти пустой: он только `imports` фиче-модули.

## Небольшой пример

```ts
@Module({
  controllers: [RoomsController],
  providers: [RoomsService],
  exports: [RoomsService],          // показываем наружу
})
export class RoomsModule {}

@Module({
  imports: [RoomsModule],           // берём то, что экспортировано
  controllers: [ReportsController], // а он внедряет RoomsService
})
export class ReportsModule {}
```

Модуль импортируется хоть в десять мест, но экземпляр `RoomsService` останется одним: модули в Nest — тоже синглтоны.

## Почему это полезно

В S3 ты резал Fastify-приложение на плагины и видел инкапсуляцию: декоратор, объявленный в плагине, не виден снаружи. Модули Nest — та же идея, но явная: `exports` — это публичный API модуля. Если завтра `RoomsService` разделится на три класса, остальные модули ничего не заметят, пока экспорт тот же. А по `imports` сразу видно, кто от кого зависит.

## Практика

Контроллер и сервис комнат уже готовы (это решение прошлого упражнения). Разложи их по модулям и добавь статистику, которая читает комнаты через `RoomsService`.

## Что должно быть

- [ ] `RoomsModule`: `RoomsController`, `RoomsService`, `exports: [RoomsService]`
- [ ] `StatsController` с `GET /stats`, внедряет `RoomsService`
- [ ] `StatsModule`: `imports: [RoomsModule]`, контроллер статистики, **без** `RoomsService` в `providers`
- [ ] `AppModule`: только `imports: [RoomsModule, StatsModule]`

## Правила поведения

- [ ] `POST /rooms` и `GET /rooms` работают как раньше
- [ ] `GET /stats` без комнат → `{ "rooms": 0, "totalCapacity": 0, "largest": null }`
- [ ] после комнат «Альфа» (6) и «Бета» (10) `GET /stats` → `{ "rooms": 2, "totalCapacity": 16, "largest": "Бета" }`
- [ ] `RoomsModule` экспортирует `RoomsService`
- [ ] `StatsModule` импортирует `RoomsModule` и не объявляет `RoomsService` сам
- [ ] у `AppModule` нет своих `controllers` и `providers`

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/app.module.ts`
- `src/rooms/rooms.module.ts`
- `src/stats/stats.module.ts`
- `src/stats/stats.controller.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 38 «Модули, контроллеры, провайдеры», упражнение 3. Ветки: `lesson-topic-38-exercise-03-feature-modules` (старт), `answer-topic-38-exercise-03-feature-modules` (решение).
