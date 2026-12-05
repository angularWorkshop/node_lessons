import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { IsInt, IsString, Length, Min } from 'class-validator';
import { AuthGuard } from '../auth/auth.guard.ts';
import { Roles } from '../auth/roles.decorator.ts';
import { RolesGuard } from '../auth/roles.guard.ts';

class CreateRoomDto {
  @IsString()
  @Length(1, 100)
  name: string;

  @IsInt()
  @Min(1)
  capacity: number;
}

@Controller('rooms')
@UseGuards(AuthGuard, RolesGuard) // порядок важен: сначала узнаём, кто это, потом проверяем роль
export class RoomsController {
  private readonly rooms: (CreateRoomDto & { id: number })[] = [];

  @Get()
  findAll() {
    return this.rooms;
  }

  @Post()
  @Roles(['admin'])
  create(@Body() dto: CreateRoomDto) {
    const room = { id: this.rooms.length + 1, ...dto };
    this.rooms.push(room);
    return room;
  }
}
