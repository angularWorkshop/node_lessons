import { Body, ConflictException, Controller, Get, Post } from '@nestjs/common';
import { CreateRoomDto, RoomDto } from './room.dto.ts';

// TODO: размети контроллер декораторами из '@nestjs/swagger':
//   класс  — @ApiTags('rooms')
//   GET    — @ApiOkResponse({ type: [RoomDto], description: 'Все комнаты' })
//   POST   — @ApiBearerAuth(), @ApiCreatedResponse({ type: RoomDto, ... }),
//            @ApiConflictResponse({ description: 'Комната с таким именем уже есть' })
@Controller('rooms')
export class RoomsController {
  private readonly rooms: RoomDto[] = [];

  @Get()
  findAll(): RoomDto[] {
    return this.rooms;
  }

  @Post()
  create(@Body() dto: CreateRoomDto): RoomDto {
    if (this.rooms.some((r) => r.name === dto.name)) throw new ConflictException('Имя занято');
    const room = { id: this.rooms.length + 1, ...dto };
    this.rooms.push(room);
    return room;
  }
}
