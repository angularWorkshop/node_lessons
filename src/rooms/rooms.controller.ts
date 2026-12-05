import { Controller } from '@nestjs/common';
import { RoomsService } from './rooms.service.ts';

// TODO: CRUD комнат под префиксом 'rooms':
//   GET    /rooms      → rooms.findAll()
//   GET    /rooms/:id  → rooms.findOne(id); id — число: @Param('id', ParseIntPipe)
//   POST   /rooms      → rooms.create(тело запроса из @Body()); статус 201 Nest поставит сам
//   DELETE /rooms/:id  → rooms.remove(id); ответ 204 без тела — @HttpCode(204)
@Controller('rooms')
export class RoomsController {
  // TODO: получи RoomsService через конструктор: constructor(private readonly rooms: RoomsService) {}
}

void RoomsService;
