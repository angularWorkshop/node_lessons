# Уроки курса «Backend на Node.js» на edutec

> Это практика к курсу **[«Backend на Node.js» на edutec](https://courses.edutec.it.com/node/home)**. Теория, задания и встроенный редактор — на платформе: [courses.edutec.it.com](https://courses.edutec.it.com).

У каждого упражнения две ветки: `lesson-…` — стартовый код, он открывается в StackBlitz; `answer-…` — эталонное решение.
Тесты запускаются сами после загрузки StackBlitz.

## Раздел 1. Node изнутри

### Тема 01. Event loop и асинхронность

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Ожидание и вычисления без блокировки | 5 | `lesson-topic-01-exercise-01-non-blocking-wait` | `answer-topic-01-exercise-01-non-blocking-wait` |
| 02 | Параллельные загрузки и таймаут | 7 | `lesson-topic-01-exercise-02-promise-combinators` | `answer-topic-01-exercise-02-promise-combinators` |

### Тема 02. Модули, package.json и конфиг

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Парсер .env | 11 | `lesson-topic-02-exercise-01-env-file-parser` | `answer-topic-02-exercise-01-env-file-parser` |
| 02 | Конфиг: значения по умолчанию и типы | 7 | `lesson-topic-02-exercise-02-config-defaults` | `answer-topic-02-exercise-02-config-defaults` |
| 03 | Конфиг: проверка и fail fast | 11 | `lesson-topic-02-exercise-03-config-validation` | `answer-topic-02-exercise-03-config-validation` |

### Тема 03. Файлы и стримы

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Построчное чтение потока | 7 | `lesson-topic-03-exercise-01-read-lines` | `answer-topic-03-exercise-01-read-lines` |
| 02 | Статистика лога и pipeline | 7 | `lesson-topic-03-exercise-02-log-stats` | `answer-topic-03-exercise-02-log-stats` |

### Тема 04. Ошибки и завершение процесса

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Классы ошибок и ответ клиенту | 7 | `lesson-topic-04-exercise-01-app-errors` | `answer-topic-04-exercise-01-app-errors` |
| 02 | Не терять ошибки в параллельной обработке | 4 | `lesson-topic-04-exercise-02-process-all` | `answer-topic-04-exercise-02-process-all` |
| 03 | Корректное завершение процесса | 11 | `lesson-topic-04-exercise-03-graceful-shutdown` | `answer-topic-04-exercise-03-graceful-shutdown` |

## Раздел 2. HTTP с нуля (node:http)

### Тема 05. Протокол HTTP

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Сервер «hello» | 9 | `lesson-topic-05-exercise-01-hello-server` | `answer-topic-05-exercise-01-hello-server` |
| 02 | Разбор запроса: /echo | 5 | `lesson-topic-05-exercise-02-echo-request` | `answer-topic-05-exercise-02-echo-request` |

### Тема 06. Роутинг руками

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Сопоставление маршрутов | 9 | `lesson-topic-06-exercise-01-route-matching` | `answer-topic-06-exercise-01-route-matching` |
| 02 | Вызов обработчиков и ошибки роутера | 7 | `lesson-topic-06-exercise-02-route-dispatch` | `answer-topic-06-exercise-02-route-dispatch` |

### Тема 07. JSON API: CRUD комнат

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Валидация комнаты | 8 | `lesson-topic-07-exercise-01-room-validation` | `answer-topic-07-exercise-01-room-validation` |
| 02 | JSON-тело и создание комнаты | 10 | `lesson-topic-07-exercise-02-json-body` | `answer-topic-07-exercise-02-json-body` |
| 03 | CRUD комнат целиком | 12 | `lesson-topic-07-exercise-03-rooms-crud` | `answer-topic-07-exercise-03-rooms-crud` |

### Тема 08. REST: фильтры, пагинация, идемпотентность

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Фильтры, сортировка и пагинация списка | 11 | `lesson-topic-08-exercise-01-list-query` | `answer-topic-08-exercise-01-list-query` |
| 02 | Строгая проверка query-параметров | 12 | `lesson-topic-08-exercise-02-query-validation` | `answer-topic-08-exercise-02-query-validation` |
| 03 | PUT и Idempotency-Key | 10 | `lesson-topic-08-exercise-03-put-idempotency` | `answer-topic-08-exercise-03-put-idempotency` |

## Раздел 3. Fastify

### Тема 09. Переезд на Fastify

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | CRUD комнат на Fastify | 12 | `lesson-topic-09-exercise-01-rooms-on-fastify` | `answer-topic-09-exercise-01-rooms-on-fastify` |
| 02 | Чем роутинг Fastify отличается от нашего | 9 | `lesson-topic-09-exercise-02-routing-differences` | `answer-topic-09-exercise-02-routing-differences` |
| 03 | Логирование через pino | 5 | `lesson-topic-09-exercise-03-logger` | `answer-topic-09-exercise-03-logger` |

### Тема 10. Валидация и сериализация

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | JSON Schema для тела запроса | 10 | `lesson-topic-10-exercise-01-body-schema` | `answer-topic-10-exercise-01-body-schema` |
| 02 | Схемы для params и query | 10 | `lesson-topic-10-exercise-02-params-query-schema` | `answer-topic-10-exercise-02-params-query-schema` |
| 03 | Схема ответа: ничего лишнего наружу | 7 | `lesson-topic-10-exercise-03-response-schema` | `answer-topic-10-exercise-03-response-schema` |

### Тема 11. Плагины, декораторы, инкапсуляция

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Маршруты комнат в плагине | 7 | `lesson-topic-11-exercise-01-rooms-plugin` | `answer-topic-11-exercise-01-rooms-plugin` |
| 02 | Общее хранилище через decorate | 6 | `lesson-topic-11-exercise-02-decorate-store` | `answer-topic-11-exercise-02-decorate-store` |
| 03 | Инкапсуляция плагинов | 7 | `lesson-topic-11-exercise-03-encapsulation` | `answer-topic-11-exercise-03-encapsulation` |

### Тема 12. Хуки

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Идентификатор запроса | 7 | `lesson-topic-12-exercise-01-request-id` | `answer-topic-12-exercise-01-request-id` |
| 02 | Время обработки и медленные запросы | 6 | `lesson-topic-12-exercise-02-timing` | `answer-topic-12-exercise-02-timing` |

### Тема 13. Единый формат ошибок

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Один обработчик для всех ошибок | 8 | `lesson-topic-13-exercise-01-error-handler` | `answer-topic-13-exercise-01-error-handler` |
| 02 | Доменные ошибки и сервисный слой | 8 | `lesson-topic-13-exercise-02-domain-errors` | `answer-topic-13-exercise-02-domain-errors` |

### Тема 14. Тестирование API через inject()

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Пишем тесты к CRUD | 6 | `lesson-topic-14-exercise-01-write-tests` | `answer-topic-14-exercise-01-write-tests` |
| 02 | Хелперы и фикстуры для тестов | 7 | `lesson-topic-14-exercise-02-test-helpers` | `answer-topic-14-exercise-02-test-helpers` |

## Раздел 4. SQL и Postgres (PGlite)

### Тема 15. Таблицы, типы, ключи

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Таблица комнат | 9 | `lesson-topic-15-exercise-01-rooms-table` | `answer-topic-15-exercise-01-rooms-table` |
| 02 | Пользователи: email без учёта регистра и роли | 7 | `lesson-topic-15-exercise-02-users-table` | `answer-topic-15-exercise-02-users-table` |

### Тема 16. CRUD на SQL

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | SELECT: фильтры, сортировка, пагинация | 11 | `lesson-topic-16-exercise-01-select-filter-sort` | `answer-topic-16-exercise-01-select-filter-sort` |
| 02 | INSERT и частичный UPDATE с RETURNING | 8 | `lesson-topic-16-exercise-02-insert-update-returning` | `answer-topic-16-exercise-02-insert-update-returning` |
| 03 | Upsert и DELETE … RETURNING | 8 | `lesson-topic-16-exercise-03-upsert-delete` | `answer-topic-16-exercise-03-upsert-delete` |

### Тема 17. Ограничения

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Ошибки ограничений → ответы API | 8 | `lesson-topic-17-exercise-01-not-null-unique-check` | `answer-topic-17-exercise-01-not-null-unique-check` |
| 02 | Брони и внешние ключи | 8 | `lesson-topic-17-exercise-02-foreign-keys` | `answer-topic-17-exercise-02-foreign-keys` |
| 03 | Брони без пересечений: EXCLUDE | 8 | `lesson-topic-17-exercise-03-no-overlap` | `answer-topic-17-exercise-03-no-overlap` |

### Тема 18. JOIN

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | INNER JOIN: брони с комнатой и автором | 8 | `lesson-topic-18-exercise-01-bookings-with-names` | `answer-topic-18-exercise-01-bookings-with-names` |
| 02 | LEFT JOIN и NOT EXISTS: свободные комнаты | 7 | `lesson-topic-18-exercise-02-rooms-without-bookings` | `answer-topic-18-exercise-02-rooms-without-bookings` |

### Тема 19. Агрегации и оконные функции

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | GROUP BY: загрузка комнат по дням | 7 | `lesson-topic-19-exercise-01-daily-load` | `answer-topic-19-exercise-01-daily-load` |
| 02 | Оконные функции: rank() и lag() | 7 | `lesson-topic-19-exercise-02-window-functions` | `answer-topic-19-exercise-02-window-functions` |

### Тема 20. Индексы и EXPLAIN

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Читаем EXPLAIN | 8 | `lesson-topic-20-exercise-01-read-explain` | `answer-topic-20-exercise-01-read-explain` |
| 02 | Индекс под запрос | 7 | `lesson-topic-20-exercise-02-add-index` | `answer-topic-20-exercise-02-add-index` |

## Раздел 5. Слой данных в приложении

### Тема 21. Параметризованные запросы

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Поиск комнат без SQL-инъекций | 8 | `lesson-topic-21-exercise-01-find-injection` | `answer-topic-21-exercise-01-find-injection` |
| 02 | Сортировка по whitelist | 7 | `lesson-topic-21-exercise-02-dynamic-order-by` | `answer-topic-21-exercise-02-dynamic-order-by` |

### Тема 22. Миграции

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Свой раннер миграций | 6 | `lesson-topic-22-exercise-01-migration-runner` | `answer-topic-22-exercise-01-migration-runner` |
| 02 | Безопасные миграции: транзакция и контрольные суммы | 7 | `lesson-topic-22-exercise-02-migration-safety` | `answer-topic-22-exercise-02-migration-safety` |

### Тема 23. Где живёт SQL: репозиторий

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | RoomsRepository: весь SQL в одном месте | 7 | `lesson-topic-23-exercise-01-rooms-repository` | `answer-topic-23-exercise-01-rooms-repository` |
| 02 | Репозиторий как зависимость | 7 | `lesson-topic-23-exercise-02-inject-repository` | `answer-topic-23-exercise-02-inject-repository` |

### Тема 24. Транзакции и гонки

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Гонка между await | 8 | `lesson-topic-24-exercise-01-check-then-insert-race` | `answer-topic-24-exercise-01-check-then-insert-race` |
| 02 | EXCLUDE: правило в схеме | 8 | `lesson-topic-24-exercise-02-exclude-constraint` | `answer-topic-24-exercise-02-exclude-constraint` |
| 03 | Откат: всё или ничего | 6 | `lesson-topic-24-exercise-03-rollback` | `answer-topic-24-exercise-03-rollback` |

### Тема 25. Пагинация и N+1

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Курсорная пагинация вместо OFFSET | 7 | `lesson-topic-25-exercise-01-keyset-pagination` | `answer-topic-25-exercise-01-keyset-pagination` |
| 02 | N+1 запросов | 4 | `lesson-topic-25-exercise-02-n-plus-one` | `answer-topic-25-exercise-02-n-plus-one` |

### Тема 26. Drizzle ORM

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Drizzle: схема базы в коде | 7 | `lesson-topic-26-exercise-01-drizzle-schema` | `answer-topic-26-exercise-01-drizzle-schema` |
| 02 | RoomsRepository на Drizzle | 7 | `lesson-topic-26-exercise-02-drizzle-queries` | `answer-topic-26-exercise-02-drizzle-queries` |
| 03 | Миграции Drizzle вместо своего раннера | 7 | `lesson-topic-26-exercise-03-drizzle-migrations` | `answer-topic-26-exercise-03-drizzle-migrations` |

## Раздел 6. Аутентификация и безопасность

### Тема 27. Хранение паролей

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Хэш пароля на scrypt | 9 | `lesson-topic-27-exercise-01-scrypt-hash` | `answer-topic-27-exercise-01-scrypt-hash` |
| 02 | Регистрация пользователя | 9 | `lesson-topic-27-exercise-02-register` | `answer-topic-27-exercise-02-register` |

### Тема 28. Сессии и JWT

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | JWT руками: подпись и проверка | 11 | `lesson-topic-28-exercise-01-jwt-sign-verify` | `answer-topic-28-exercise-01-jwt-sign-verify` |
| 02 | Логин: access и refresh | 10 | `lesson-topic-28-exercise-02-login` | `answer-topic-28-exercise-02-login` |
| 03 | Ротация refresh-токенов | 8 | `lesson-topic-28-exercise-03-refresh-rotation` | `answer-topic-28-exercise-03-refresh-rotation` |

### Тема 29. Авторизация

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Хук аутентификации | 10 | `lesson-topic-29-exercise-01-auth-hook` | `answer-topic-29-exercise-01-auth-hook` |
| 02 | Роли: только админ | 6 | `lesson-topic-29-exercise-02-roles` | `answer-topic-29-exercise-02-roles` |
| 03 | Владелец брони | 7 | `lesson-topic-29-exercise-03-ownership` | `answer-topic-29-exercise-03-ownership` |

### Тема 30. Защита API

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Лимит попыток входа | 7 | `lesson-topic-30-exercise-01-rate-limit` | `answer-topic-30-exercise-01-rate-limit` |
| 02 | CORS, заголовки безопасности, лимит тела | 7 | `lesson-topic-30-exercise-02-cors-headers-limits` | `answer-topic-30-exercise-02-cors-headers-limits` |

## Раздел 7. Боевые мелочи

### Тема 31. Конфиг и окружения

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Конфиг на TypeBox-схеме | 11 | `lesson-topic-31-exercise-01-env-schema` | `answer-topic-31-exercise-01-env-schema` |

### Тема 32. Структурированные логи

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Request-id сквозь логи | 9 | `lesson-topic-32-exercise-01-request-id-logs` | `answer-topic-32-exercise-01-request-id-logs` |
| 02 | Секреты не попадают в логи | 5 | `lesson-topic-32-exercise-02-redaction` | `answer-topic-32-exercise-02-redaction` |

### Тема 33. Health-check и graceful shutdown

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Liveness и readiness: /health и /ready | 6 | `lesson-topic-33-exercise-01-health-ready` | `answer-topic-33-exercise-01-health-ready` |
| 02 | Graceful shutdown: дренаж, onClose, таймаут | 7 | `lesson-topic-33-exercise-02-graceful-close` | `answer-topic-33-exercise-02-graceful-close` |

### Тема 34. Фоновые задачи

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Очередь напоминаний о брони | 8 | `lesson-topic-34-exercise-01-in-process-queue` | `answer-topic-34-exercise-01-in-process-queue` |
| 02 | Ретраи с экспоненциальной задержкой | 9 | `lesson-topic-34-exercise-02-retries-backoff` | `answer-topic-34-exercise-02-retries-backoff` |

### Тема 35. Кэширование

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Кэш списка комнат и инвалидация | 8 | `lesson-topic-35-exercise-01-memory-cache` | `answer-topic-35-exercise-01-memory-cache` |
| 02 | ETag и 304 Not Modified | 9 | `lesson-topic-35-exercise-02-etag` | `answer-topic-35-exercise-02-etag` |

### Тема 36. OpenAPI

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Спецификация из схем: @fastify/swagger | 10 | `lesson-topic-36-exercise-01-swagger-from-schemas` | `answer-topic-36-exercise-01-swagger-from-schemas` |
| 02 | Проверка контракта API | 7 | `lesson-topic-36-exercise-02-contract-check` | `answer-topic-36-exercise-02-contract-check` |

## Раздел 8. NestJS

### Тема 38. Модули, контроллеры, провайдеры

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Первый контроллер в NestJS | 5 | `lesson-topic-38-exercise-01-first-controller` | `answer-topic-38-exercise-01-first-controller` |
| 02 | Провайдеры: логика отдельно от HTTP | 9 | `lesson-topic-38-exercise-02-rooms-crud` | `answer-topic-38-exercise-02-rooms-crud` |
| 03 | Модули: делим приложение на фичи | 6 | `lesson-topic-38-exercise-03-feature-modules` | `answer-topic-38-exercise-03-feature-modules` |

### Тема 39. DI и IoC

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Токены и кастомные провайдеры | 6 | `lesson-topic-39-exercise-01-injection-tokens` | `answer-topic-39-exercise-01-injection-tokens` |
| 02 | Фабричные и асинхронные провайдеры | 6 | `lesson-topic-39-exercise-02-factory-providers` | `answer-topic-39-exercise-02-factory-providers` |
| 03 | Скоупы провайдеров | 6 | `lesson-topic-39-exercise-03-provider-scopes` | `answer-topic-39-exercise-03-provider-scopes` |

### Тема 40. DTO и валидация

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | DTO и ValidationPipe | 8 | `lesson-topic-40-exercise-01-validation-pipe` | `answer-topic-40-exercise-01-validation-pipe` |
| 02 | Query-DTO и PartialType | 8 | `lesson-topic-40-exercise-02-query-and-update` | `answer-topic-40-exercise-02-query-and-update` |
| 03 | DTO брони: даты, массивы и свой валидатор | 9 | `lesson-topic-40-exercise-03-booking-dto` | `answer-topic-40-exercise-03-booking-dto` |

### Тема 41. Guards и JWT

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Guards: аутентификация по JWT | 8 | `lesson-topic-41-exercise-01-jwt-guard` | `answer-topic-41-exercise-01-jwt-guard` |
| 02 | Роли: свой декоратор и RolesGuard | 7 | `lesson-topic-41-exercise-02-roles-guard` | `answer-topic-41-exercise-02-roles-guard` |
| 03 | Глобальный guard, @Public() и @CurrentUser() | 8 | `lesson-topic-41-exercise-03-global-guard` | `answer-topic-41-exercise-03-global-guard` |

### Тема 42. Filters, interceptors, pipes

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Exception filters: единый формат ошибок | 6 | `lesson-topic-42-exercise-01-exception-filter` | `answer-topic-42-exercise-01-exception-filter` |
| 02 | Interceptors: код вокруг обработчика | 6 | `lesson-topic-42-exercise-02-logging-interceptor` | `answer-topic-42-exercise-02-logging-interceptor` |
| 03 | Свои пайпы: разобрать и найти | 7 | `lesson-topic-42-exercise-03-custom-pipes` | `answer-topic-42-exercise-03-custom-pipes` |

### Тема 43. Drizzle в Nest, транзакции

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Drizzle как модуль Nest | 6 | `lesson-topic-43-exercise-01-database-module` | `answer-topic-43-exercise-01-database-module` |
| 02 | Транзакции в Nest: BookingsModule целиком | 7 | `lesson-topic-43-exercise-02-bookings-transaction` | `answer-topic-43-exercise-02-bookings-transaction` |

### Тема 44. Конфиг и Swagger

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Конфиг: @nestjs/config и валидация окружения | 6 | `lesson-topic-44-exercise-01-config-module` | `answer-topic-44-exercise-01-config-module` |
| 02 | Swagger: документация из кода | 8 | `lesson-topic-44-exercise-02-swagger-docs` | `answer-topic-44-exercise-02-swagger-docs` |

### Тема 45. Тестирование

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | Unit-тесты: Test.createTestingModule | 7 | `lesson-topic-45-exercise-01-unit-testing-module` | `answer-topic-45-exercise-01-unit-testing-module` |
| 02 | E2E-тесты: всё приложение через inject() | 7 | `lesson-topic-45-exercise-02-e2e-inject` | `answer-topic-45-exercise-02-e2e-inject` |

## Раздел 9. Финальный проект

### Тема 46. Финальный проект: API бронирования переговорок

| # | Упражнение | Тестов | Старт | Решение |
|---|---|---|---|---|
| 01 | API бронирования на Fastify | 37 | `lesson-topic-46-exercise-01-final-fastify` | `answer-topic-46-exercise-01-final-fastify` |
| 02 | API бронирования на NestJS | 37 | `lesson-topic-46-exercise-02-final-nestjs` | `answer-topic-46-exercise-02-final-nestjs` |

## Уроки только с теорией (без репо и веток)

- Тема 37. Деплой и Docker — 01. Образ Docker для Node-сервиса
- Тема 37. Деплой и Docker — 02. Выкладка в прод: миграции, rolling update, наблюдаемость
