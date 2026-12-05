import { Body, Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';

@Controller('rooms')
export class RoomsController {
  @Get()
  findAll() {
    return [{ id: 1, name: 'Альфа' }];
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    throw new NotFoundException(`Комната ${id} не найдена`);
  }

  @Post()
  create(@Body() body: { name: string }) {
    return { id: 2, name: body.name };
  }
}
