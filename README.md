# Сервер «hello»

## Что здесь важно понять
- HTTP — это текст: стартовая строка (`GET /hello?name=Ann HTTP/1.1`), заголовки, пустая строка, тело. Ответ устроен так же, только начинается со статуса: `HTTP/1.1 200 OK`.
- `http.createServer(handler)` вызывает `handler(req, res)` на каждый запрос. `req` — что прислал клиент, `res` — куда ты пишешь ответ.
- `req.url` — это только путь и query (`/hello?name=Ann`). Разбирай его через `new URL(req.url, 'http://localhost')`: дальше `url.pathname` и `url.searchParams`.
- `searchParams.get()` сам декодирует percent-encoding: `%D0%90%D0%BD%D1%8F` превращается в «Аня».
- `res.writeHead(status, headers)` и `res.end(body)` — статус, заголовки и тело. `Content-Type` говорит клиенту, как читать тело.
- `Content-Length` считается в байтах, а не в символах: «Привет» — 6 символов, но 12 байт в UTF-8. Используй `Buffer.byteLength(text)`.
- Путь есть, а метод не тот — это `405 Method Not Allowed` с заголовком `Allow`. Пути нет — `404 Not Found`.

## Небольшой пример
```ts
import { createServer } from 'node:http';

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const text = `Ты запросил ${url.pathname}`;
  res.writeHead(200, {
    'content-type': 'text/plain; charset=utf-8',
    'content-length': String(Buffer.byteLength(text)),
  });
  res.end(text);
}).listen(3000);
```
Сервер отвечает на любой путь. Обрати внимание на базу в `new URL`: без неё строка `/hello` не разберётся.

## Почему это полезно
Фреймворки вроде Fastify делают всё это за тебя. Но когда в API бронирования клиент жалуется на «обрезанный ответ» или кривую кириллицу, ты будешь знать, где искать: в `Content-Length`, посчитанном по символам, или в забытом `charset`.

Разница между 404 и 405 тоже не формальность. 405 с `Allow` подсказывает клиенту, что ресурс существует и какие методы у него есть.

## Практика
Реализуй `handler` в `src/app.ts`. `npm run dev` поднимает живой сервер на порту 3000 для превью и `curl -i`, а тесты зовут `handler` напрямую через light-my-request, без сети.

## Что должно быть в коде
- [ ] `export async function handler(req, res)` в `src/app.ts`
- [ ] маршруты `/` и `/hello`, всё остальное — 404

## Правила поведения
- [ ] `GET /` отвечает `200` и телом `Hello, World!`
- [ ] у `GET /` заголовок `Content-Type: text/plain; charset=utf-8`
- [ ] `POST /` — `405`, заголовок `Allow: GET`, тело `Method Not Allowed`
- [ ] `GET /hello?name=Ann` — `200`, `Hello, Ann!`
- [ ] без `name`, с пустым `name` или с `name` из одних пробелов — `Hello, World!`
- [ ] `GET /hello?name=%D0%90%D0%BD%D1%8F` — `Hello, Аня!`, а `Content-Length` равен длине ответа в байтах
- [ ] `DELETE /hello?name=Ann` — `405` с `Allow: GET`
- [ ] неизвестный путь (`/rooms`) — `404` и тело `Not Found`
- [ ] путь сравнивается без query: `/?utm_source=mail` — это обычный `GET /` со статусом `200`

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 5 «Протокол HTTP», упражнение 1. Ветки: `lesson-topic-05-exercise-01-hello-server` (старт), `answer-topic-05-exercise-01-hello-server` (решение).
