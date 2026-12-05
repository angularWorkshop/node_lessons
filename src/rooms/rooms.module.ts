import { Module } from '@nestjs/common';
import { CLOCK, systemClock } from '../clock.ts';
import { RoomsController } from './rooms.controller.ts';
import { InMemoryRoomsRepository, ROOMS_REPOSITORY } from './rooms.repository.ts';
import { RoomsService } from './rooms.service.ts';

@Module({
  controllers: [RoomsController],
  providers: [
    RoomsService,
    { provide: ROOMS_REPOSITORY, useClass: InMemoryRoomsRepository },
    { provide: CLOCK, useValue: systemClock },
  ],
})
export class RoomsModule {}
