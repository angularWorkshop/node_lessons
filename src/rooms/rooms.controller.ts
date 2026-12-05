import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsInt, IsString, Length, Min } from 'class-validator';
import { RoomsRepository } from './rooms.repository.ts';

class CreateRoomDto {
  @IsString()
  @Length(1, 100)
  name: string;

  @IsInt()
  @Min(1)
  capacity: number;
}

@Controller('rooms')
export class RoomsController {
  constructor(private readonly rooms: RoomsRepository) {}

  @Get()
  findAll() {
    return this.rooms.findAll();
  }

  @Post()
  create(@Body() dto: CreateRoomDto) {
    return this.rooms.create(dto);
  }
}
