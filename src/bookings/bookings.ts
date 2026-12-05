import {
  Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, Inject, Injectable, Module,
  NotFoundException, Param, Post, Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsISO8601, IsOptional, IsString, Length, Matches, Min } from 'class-validator';
import { and, asc, eq, gt, lt, sql, type SQL } from 'drizzle-orm';
import { CurrentUser, type AuthUser } from '../auth/decorators.ts';
import { decodeTimeCursor, encodeCursor } from '../common/cursor.ts';
import { ID_PIPE, ValidationFailedException } from '../common/validation.ts';
import { PageQuery } from '../common/page.query.ts';
import { DB, pgCode, type Db } from '../db/db.ts';
import { bookings, rooms } from '../db/schema.ts';

/** ISO 8601 с часовым поясом: 2031-01-01T10:00:00Z или …+03:00. */
const WITH_TZ = /(Z|[+-]\d{2}:\d{2})$/;

export class CreateBookingDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  roomId: number;

  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Length(1, 200)
  title: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  @Matches(WITH_TZ, { message: 'startsAt must include a time zone' })
  startsAt: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  @Matches(WITH_TZ, { message: 'endsAt must include a time zone' })
  endsAt: string;
}

export class ListBookingsQuery extends PageQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  roomId?: number;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  from?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  to?: string;
}

@Injectable()
export class BookingsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async list({ roomId, from, to, limit, cursor }: ListBookingsQuery) {
    const where: SQL[] = [];
    if (roomId !== undefined) where.push(eq(bookings.roomId, roomId));
    // Окно [from, to): бронь попадает, если пересекается с ним.
    if (from) where.push(gt(bookings.endsAt, new Date(from)));
    if (to) where.push(lt(bookings.startsAt, new Date(to)));
    if (cursor) {
      const c = decodeTimeCursor(cursor);
      // Keyset по составному ключу: сравнение кортежей (starts_at, id) > (:t, :id).
      where.push(sql`(${bookings.startsAt}, ${bookings.id}) > (${c.startsAt}::timestamptz, ${c.id}::integer)`);
    }
    const rows = await this.db
      .select()
      .from(bookings)
      .where(and(...where))
      .orderBy(asc(bookings.startsAt), asc(bookings.id))
      .limit(limit + 1);
    const items = rows.slice(0, limit);
    const last = items.at(-1);
    return { items, nextCursor: rows.length > limit && last ? encodeCursor([last.startsAt.toISOString(), last.id]) : null };
  }

  async get(id: number) {
    const [booking] = await this.db.select().from(bookings).where(eq(bookings.id, id));
    if (!booking) throw new NotFoundException(`Бронь ${id} не найдена`);
    return booking;
  }

  /**
   * Проверка комнаты и вставка — в одной транзакции; от пересечений защищает EXCLUDE в базе:
   * параллельные запросы не проскочат между SELECT и INSERT (код 23P01 → 409).
   */
  async create(user: AuthUser, dto: CreateBookingDto) {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    if (endsAt <= startsAt) throw new ValidationFailedException([{ field: 'endsAt', message: 'must be after startsAt' }]);
    try {
      return await this.db.transaction(async (tx) => {
        const [room] = await tx.select({ id: rooms.id }).from(rooms).where(eq(rooms.id, dto.roomId));
        if (!room) throw new NotFoundException(`Комната ${dto.roomId} не найдена`);
        const [created] = await tx
          .insert(bookings)
          .values({ roomId: room.id, userId: user.id, title: dto.title, startsAt, endsAt })
          .returning();
        return created!;
      });
    } catch (err) {
      if (pgCode(err) === '23P01') throw new ConflictException('Комната на это время уже занята');
      if (pgCode(err) === '23503') throw new NotFoundException(`Комната ${dto.roomId} не найдена`);
      throw err;
    }
  }

  /** Отменить может автор брони или админ. Сначала 404, потом 403. */
  async cancel(user: AuthUser, id: number) {
    const booking = await this.get(id);
    if (booking.userId !== user.id && user.role !== 'admin') throw new ForbiddenException('Отменить бронь может только автор или админ');
    await this.db.delete(bookings).where(eq(bookings.id, id));
  }
}

@ApiTags('bookings')
@ApiBearerAuth()
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  list(@Query() query: ListBookingsQuery) {
    return this.bookings.list(query);
  }

  @Get(':id')
  get(@Param('id', ID_PIPE) id: number) {
    return this.bookings.get(id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBookingDto) {
    return this.bookings.create(user, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  async cancel(@CurrentUser() user: AuthUser, @Param('id', ID_PIPE) id: number) {
    await this.bookings.cancel(user, id);
  }
}

@Module({ controllers: [BookingsController], providers: [BookingsService] })
export class BookingsModule {}
