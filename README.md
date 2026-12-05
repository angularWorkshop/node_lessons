# CORS, заголовки безопасности, лимит тела

## Что здесь важно понять
- **CORS** — правило браузера, а не сервера. Скрипт со страницы `http://localhost:5173` не прочитает ответ API с другого источника, если API не разрешит это заголовком `Access-Control-Allow-Origin`. Для «непростых» запросов (`DELETE`, заголовок `Authorization`, JSON) браузер сначала шлёт **preflight** — `OPTIONS` с вопросами «можно метод? можно заголовки?».
- CORS **не защищает сервер**: `curl` и бот на сервере его игнорируют. Он защищает пользователя: чужой сайт в его браузере не прочитает ответы нашего API. Поэтому разрешаем конкретный список источников из конфига и никогда не ставим `*` для API с авторизацией.
- Сервер отвечает `Vary: Origin`, ведь ответ зависит от источника, и кэш между браузером и API не должен перепутать ответы. `@fastify/cors` ставит его сам.
- Наш токен приходит в `Authorization`, а не в куке. Поэтому `credentials` не нужны, и CSRF через куки нам не грозит. С куками понадобились бы `credentials: true` и защита от CSRF.
- **Заголовки безопасности** — дешёвая страховка: `X-Content-Type-Options: nosniff` (браузер не угадывает тип), `X-Frame-Options` и `frame-ancestors` в CSP (нас не встроят во фрейм ради кликджекинга), `Strict-Transport-Security` (только HTTPS). `@fastify/helmet` ставит набор разумных значений на каждый ответ, включая ошибки.
- **Лимит тела.** Fastify по умолчанию принимает тело до 1 МиБ. Нашему API хватит 16 КиБ, а меньший лимит — меньше памяти и CPU на злонамеренный JSON. Тело больше лимита отвергается до парсинга с `413`, и наш обработчик ошибок уже превращает его в `PAYLOAD_TOO_LARGE`.

## Небольшой пример
```ts
app.register(fastifyCors, {
  origin: ['http://localhost:5173'],          // массив строк — точное совпадение
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,                                // браузер кэширует preflight 10 минут
});
```

## Почему это полезно
`Access-Control-Allow-Origin: *` вместе с отражением любого `Origin` — частая находка аудитов. Отсутствующие заголовки безопасности — первое, что подсвечивают сканеры. Всё это настраивается за десять строк и закрывает целые классы атак.

## Практика
В `src/app.ts`: `bodyLimit: BODY_LIMIT` в опциях Fastify, `@fastify/helmet` по умолчанию, `@fastify/cors` со списком `options.corsOrigins ?? CORS_ORIGINS` (из `config.ts`, переменная окружения `CORS_ORIGINS`).

## Что должно быть в коде
- [ ] `bodyLimit: BODY_LIMIT`
- [ ] `app.register(fastifyHelmet)`
- [ ] `app.register(fastifyCors, { origin, methods, allowedHeaders, maxAge: 600 })`

## Правила поведения
- [ ] preflight с `http://localhost:5173` → `204`, разрешены `DELETE` и `Authorization`, `Access-Control-Max-Age: 600`
- [ ] `GET` с разрешённого источника → `Access-Control-Allow-Origin` = этот источник, `Vary: Origin`
- [ ] чужой источник не получает `Access-Control-Allow-Origin`
- [ ] `buildApp(db, { corsOrigins: [...] })` меняет список
- [ ] на `/health` и на `404`: `nosniff`, `X-Frame-Options`, `Strict-Transport-Security`, `Content-Security-Policy`
- [ ] тело больше 16 КиБ → `413 PAYLOAD_TOO_LARGE`
- [ ] тело 10 КиБ доходит до схемы → `400 VALIDATION`

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 30 «Защита API», упражнение 2. Ветки: `lesson-topic-30-exercise-02-cors-headers-limits` (старт), `answer-topic-30-exercise-02-cors-headers-limits` (решение).
