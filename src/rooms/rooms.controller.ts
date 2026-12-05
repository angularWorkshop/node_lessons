import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { CreateRoomDto } from './create-room.dto.ts';
import { ListRoomsQuery } from './list-rooms.query.ts';
import { RoomsService } from './rooms.service.ts';
import { UpdateRoomDto } from './update-room.dto.ts';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  @Get()
  findAll(@Query() query: ListRoomsQuery) {
    return this.rooms.findAll(query);
  }

  @Post()
  create(@Body() dto: CreateRoomDto) {
    return this.rooms.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateRoomDto) {
    return this.rooms.update(id, dto);
  }
}
