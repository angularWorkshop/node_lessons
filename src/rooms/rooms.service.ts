import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../clock.ts';
import { ROOMS_REPOSITORY, type RoomsRepository } from './rooms.repository.ts';

@Injectable()
export class RoomsService {
  constructor(
    @Inject(ROOMS_REPOSITORY) private readonly repo: RoomsRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  findAll() {
    return this.repo.findAll();
  }

  create(data: { name: string; capacity: number }) {
    return this.repo.create({ name: data.name, capacity: data.capacity, createdAt: this.clock.now().toISOString() });
  }
}
