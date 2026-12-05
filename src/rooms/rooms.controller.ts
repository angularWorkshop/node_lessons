import { Body, Controller, Get, NotFoundException, Param, ParseIntPipe, Post } from '@nestjs/common';
import { IsInt, IsString, Length, Min } from 'class-validator';
import { RoomNameTakenError } from '../errors/domain-error.ts';

class CreateRoomDto {
  @IsString()
  @Length(1, 100)
  name: string;

  @IsInt()
  @Min(1)
  capacity: number;
}

@Controller()
export class RoomsController {
  private readonly rooms: (CreateRoomDto & { id: number })[] = [];

  @Get('rooms/:id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    const room = this.rooms.find((r) => r.id === id);
    if (!room) throw new NotFoundException(`Комната ${id} не найдена`);
    return room;
  }

  @Post('rooms')
  create(@Body() dto: CreateRoomDto) {
    if (this.rooms.some((r) => r.name === dto.name)) throw new RoomNameTakenError(dto.name);
    const room = { id: this.rooms.length + 1, ...dto };
    this.rooms.push(room);
    return room;
  }

  @Get('boom')
  boom() {
    throw new Error('пароль от БД: hunter2');
  }
}
