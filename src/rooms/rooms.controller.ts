import { Body, Controller, Get, Post } from '@nestjs/common';
import { RoomsService } from './rooms.service.ts';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  @Get()
  findAll() {
    return this.rooms.findAll();
  }

  @Post()
  create(@Body() body: { name: string; capacity: number }) {
    return this.rooms.create(body);
  }
}
