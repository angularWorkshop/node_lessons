import { Body, Controller, Get, Post } from '@nestjs/common';
// DTO импортируется как ЗНАЧЕНИЕ (не import type): ValidationPipe нужен сам класс в рантайме.
import { CreateRoomDto } from './create-room.dto.ts';
import { RoomsService } from './rooms.service.ts';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  @Get()
  findAll() {
    return this.rooms.findAll();
  }

  @Post()
  create(@Body() dto: CreateRoomDto) {
    return this.rooms.create(dto);
  }
}
