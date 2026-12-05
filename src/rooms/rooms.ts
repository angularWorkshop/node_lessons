import {
  Body, ConflictException, Controller, Delete, Get, HttpCode, Inject, Injectable, Module, NotFoundException, Param, Post, Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { asc, eq, gt } from 'drizzle-orm';
import { Roles } from '../auth/decorators.ts';
import { decodeIdCursor, encodeCursor } from '../common/cursor.ts';
import { ID_PIPE } from '../common/validation.ts';
import { PageQuery } from '../common/page.query.ts';
import { DB, pgCode, type Db } from '../db/db.ts';
import { rooms } from '../db/schema.ts';

export class CreateRoomDto {
  @ApiProperty({ minLength: 1, maxLength: 100 })
  @IsString()
  @Length(1, 100)
  name: string;

  @ApiProperty({ minimum: 1, maximum: 1000 })
  @IsInt()
  @Min(1)
  @Max(1000)
  capacity: number;

  @ApiPropertyOptional({ type: [String], maxItems: 20 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 50, { each: true })
  equipment?: string[];
}

@Injectable()
export class RoomsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Keyset: WHERE id > :cursor ORDER BY id LIMIT n+1 — лишняя запись говорит, есть ли следующая страница. */
  async list({ limit, cursor }: PageQuery) {
    const afterId = cursor ? decodeIdCursor(cursor) : 0;
    const rows = await this.db.select().from(rooms).where(gt(rooms.id, afterId)).orderBy(asc(rooms.id)).limit(limit + 1);
    const items = rows.slice(0, limit);
    return { items, nextCursor: rows.length > limit ? encodeCursor([items.at(-1)!.id]) : null };
  }

  async get(id: number) {
    const [room] = await this.db.select().from(rooms).where(eq(rooms.id, id));
    if (!room) throw new NotFoundException(`Комната ${id} не найдена`);
    return room;
  }

  async create({ name, capacity, equipment = [] }: CreateRoomDto) {
    try {
      const [room] = await this.db.insert(rooms).values({ name, capacity, equipment }).returning();
      return room!;
    } catch (err) {
      if (pgCode(err) === '23505') throw new ConflictException(`Комната «${name}» уже есть`);
      throw err;
    }
  }

  /** Брони комнаты удаляет ON DELETE CASCADE в базе. */
  async remove(id: number) {
    const deleted = await this.db.delete(rooms).where(eq(rooms.id, id)).returning({ id: rooms.id });
    if (!deleted.length) throw new NotFoundException(`Комната ${id} не найдена`);
  }
}

@ApiTags('rooms')
@ApiBearerAuth()
@Controller('rooms')
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  @Get()
  list(@Query() query: PageQuery) {
    return this.rooms.list(query);
  }

  @Get(':id')
  get(@Param('id', ID_PIPE) id: number) {
    return this.rooms.get(id);
  }

  @Post()
  @Roles(['admin'])
  create(@Body() dto: CreateRoomDto) {
    return this.rooms.create(dto);
  }

  @Delete(':id')
  @Roles(['admin'])
  @HttpCode(204)
  async remove(@Param('id', ID_PIPE) id: number) {
    await this.rooms.remove(id);
  }
}

@Module({ controllers: [RoomsController], providers: [RoomsService] })
export class RoomsModule {}
