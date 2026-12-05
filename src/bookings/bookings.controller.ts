import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { IsInt, IsString, Length, Min } from 'class-validator';
import type { AuthUser } from '../auth/auth.types.ts';
import { CurrentUser } from '../auth/current-user.decorator.ts';
import { BookingsService } from './bookings.service.ts';

class CreateBookingDto {
  @IsInt()
  @Min(1)
  roomId: number;

  @IsString()
  @Length(1, 200)
  title: string;
}

// Обрати внимание: здесь нет @UseGuards — защищает глобальный guard.
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get('mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.bookings.mine(user);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBookingDto) {
    return this.bookings.create(user, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    this.bookings.cancel(user, id);
  }
}
