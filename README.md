# Конфиг: проверка и fail fast

## Что здесь важно понять
- Fail fast: если конфиг неправильный, процесс должен упасть **при старте**, а не через час на первом запросе к базе.
- `Number('abc')` даёт `NaN` без всякой ошибки. Проверяй формат строкой (`/^\d+$/`) и диапазон числом.
- Значения из фиксированного списка (`NODE_ENV`, `LOG_LEVEL`) сверяй со списком. Опечатка `prod` вместо `production` должна быть ошибкой, а не тихим переходом на значение по умолчанию.
- Бывают условные правила: `DATABASE_URL` обязателен только в production.
- Собирай **все** проблемы и бросай одну ошибку со списком. Иначе человек чинит одну переменную, перезапускает и узнаёт о следующей.
- В каждой строке ошибки называй переменную: `PORT: expected an integer between 1 and 65535, got "abc"`.

## Небольшой пример
```ts
const issues: string[] = [];

if (!['debug', 'info'].includes(level)) {
  issues.push(`LOG_LEVEL: expected debug or info, got "${level}"`);
}
if (!/^\d+$/.test(rawPort)) {
  issues.push(`PORT: expected digits, got "${rawPort}"`);
}

if (issues.length > 0) throw new ConfigError(issues);
```
Проверки не прерываются на первой ошибке: всё складывается в `issues`, и в конце бросается одна ошибка.

## Почему это полезно
Сервер бронирований выкатили с `PORT=80 80` (лишний пробел при копировании). Без проверки `Number` вернёт `NaN`, и сервер либо не поднимется с невнятной ошибкой, либо поднимется на случайном порту. С проверкой деплой сразу падает с сообщением, где написаны имя переменной и плохое значение.

Оркестратор (Kubernetes, systemd) видит упавший процесс и не переключает на него трафик. Сломанная версия просто не доезжает до пользователей.

## Практика
Продолжаем с того места, где остановились. В `src/config.ts` добавь в `loadConfig` проверки и сбор ошибок в `ConfigError`. Попробуй `PORT=abc LOG_LEVEL=loud npm run dev`: должны вывестись обе ошибки.

## Что должно быть в коде
- [ ] `ConfigError` со свойством `issues: string[]` (класс уже есть)
- [ ] проверка `PORT`: только цифры, целое число от 1 до 65535
- [ ] проверка `NODE_ENV` и `LOG_LEVEL` по спискам `NODE_ENVS` и `LOG_LEVELS`
- [ ] обязательный `DATABASE_URL` при `NODE_ENV=production`
- [ ] одна ошибка `throw new ConfigError(issues)` после всех проверок

## Правила поведения
- [ ] `PORT` со значениями `abc`, `0`, `70000`, `3.5`, `-1`, `80 80` даёт `ConfigError`, и в `issues` есть строка с `PORT`
- [ ] `LOG_LEVEL: 'verbose'` — ошибка про `LOG_LEVEL`
- [ ] `NODE_ENV: 'prod'` — ошибка про `NODE_ENV`
- [ ] `NODE_ENV: 'production'` без `DATABASE_URL` — ошибка про `DATABASE_URL`
- [ ] `PORT: 'abc'`, `LOG_LEVEL: 'loud'`, `NODE_ENV: 'production'` вместе дают ровно 3 строки в `issues`
- [ ] у `ConfigError` `name === 'ConfigError'`, а `message` упоминает `PORT`

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # демо из src/
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 2 «Модули, package.json и конфиг», упражнение 3. Ветки: `lesson-topic-02-exercise-03-config-validation` (старт), `answer-topic-02-exercise-03-config-validation` (решение).
