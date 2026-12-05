import { Body, ConflictException, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiConflictResponse, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CreateRoomDto, RoomDto } from './room.dto.ts';

@ApiTags('rooms')
@Controller('rooms')
export class RoomsController {
  private readonly rooms: RoomDto[] = [];

  @Get()
  @ApiOkResponse({ type: [RoomDto], description: 'Все комнаты' })
  findAll(): RoomDto[] {
    return this.rooms;
  }

  @Post()
  @ApiBearerAuth()
  @ApiCreatedResponse({ type: RoomDto, description: 'Комната создана' })
  @ApiConflictResponse({ description: 'Комната с таким именем уже есть' })
  create(@Body() dto: CreateRoomDto): RoomDto {
    if (this.rooms.some((r) => r.name === dto.name)) throw new ConflictException('Имя занято');
    const room = { id: this.rooms.length + 1, ...dto };
    this.rooms.push(room);
    return room;
  }
}
