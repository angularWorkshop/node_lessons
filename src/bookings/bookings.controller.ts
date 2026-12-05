import { BadRequestException, Body, Controller, Get, Post } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Type } from 'class-transformer';
import { IsDate } from 'class-validator';
import type { Env } from '../config/env.validation.ts';

class CreateBookingDto {
  @Type(() => Date)
  @IsDate()
  startsAt: Date;

  @Type(() => Date)
  @IsDate()
  endsAt: Date;
}

@Controller()
export class BookingsController {
  constructor(
    // <Env, true>: get() знает типы ключей и не возвращает undefined.
    private readonly config: ConfigService<Env, true>,
    private readonly jwt: JwtService,
  ) {}

  @Get('config/public')
  publicConfig() {
    return { maxBookingHours: this.config.get('BOOKING_MAX_HOURS', { infer: true }) };
  }

  @Post('bookings')
  create(@Body() dto: CreateBookingDto) {
    const max = this.config.get('BOOKING_MAX_HOURS', { infer: true });
    const hours = (dto.endsAt.getTime() - dto.startsAt.getTime()) / 3_600_000;
    if (hours > max) throw new BadRequestException(`Бронь не дольше ${max} ч`);
    return { hours };
  }

  @Get('token')
  async token() {
    return { accessToken: await this.jwt.signAsync({ sub: 1 }) };
  }
}
