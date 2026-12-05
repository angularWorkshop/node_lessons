import { Module } from '@nestjs/common';
import { RoomsController } from './rooms.controller.ts';
import { RoomsService } from './rooms.service.ts';

@Module({
  controllers: [RoomsController],
  providers: [
    RoomsService,
    // TODO: { provide: ROOMS_REPOSITORY, useClass: InMemoryRoomsRepository }
    // TODO: { provide: CLOCK, useValue: systemClock }
  ],
})
export class RoomsModule {}
