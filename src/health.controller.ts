// TODO: импортируй Controller и Get из '@nestjs/common'.

// TODO: повесь на класс @Controller('health'), а на метод — @Get().
// Метод должен вернуть объект { status: 'ok' } — Nest сам превратит его в JSON.
export class HealthController {
  check() {
    return {};
  }
}
