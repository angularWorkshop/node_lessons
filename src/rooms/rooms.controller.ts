import { Body, Controller, Get, Inject, Post } from '@nestjs/common';
import { ROOMS_REPOSITORY, type PgRoomsRepository } from './pg-rooms.repository.ts';

@Controller('rooms')
export class RoomsController {
  constructor(@Inject(ROOMS_REPOSITORY) private readonly repo: PgRoomsRepository) {}

  @Get()
  findAll() {
    return this.repo.findAll();
  }

  @Post()
  create(@Body() body: { name: string; capacity: number }) {
    return this.repo.create(body);
  }
}
