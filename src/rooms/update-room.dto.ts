import { PartialType } from '@nestjs/mapped-types';
import { CreateRoomDto } from './create-room.dto.ts';

/** Те же поля и правила, что у CreateRoomDto, но все необязательные. */
export class UpdateRoomDto extends PartialType(CreateRoomDto) {}
