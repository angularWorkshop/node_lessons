// TODO: импортируй Controller, Get, Param, Query из '@nestjs/common'.

function greet(name?: string) {
  return { message: `Привет, ${name?.trim() || 'гость'}!` };
}

// TODO: контроллер с префиксом 'hello' и двумя маршрутами:
//   GET /hello?name=Макс  → greet(name из query)
//   GET /hello/:name      → greet(name из пути)
export class HelloController {
  hello(name?: string) {
    return greet(name);
  }
}
