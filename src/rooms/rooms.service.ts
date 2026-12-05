import { Injectable } from '@nestjs/common';
import { InMemoryRoomsRepository } from './rooms.repository.ts';

@Injectable()
export class RoomsService {
  // TODO: сервис сам создаёт хранилище и сам берёт время — подменить их в тесте нельзя.
  // Получи обе зависимости через конструктор по токенам:
  //   @Inject(ROOMS_REPOSITORY) private readonly repo: RoomsRepository
  //   @Inject(CLOCK) private readonly clock: Clock
  // (интерфейсы импортируй как типы: import { CLOCK, type Clock } from '../clock.ts')
  private readonly repo = new InMemoryRoomsRepository();

  findAll() {
    return this.repo.findAll();
  }

  create(data: { name: string; capacity: number }) {
    // TODO: время создания — из clock.now(), а не new Date()
    return this.repo.create({ name: data.name, capacity: data.capacity, createdAt: new Date().toISOString() });
  }
}
