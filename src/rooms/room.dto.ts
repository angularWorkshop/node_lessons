import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

// class-validator проверяет, @ApiProperty описывает для документации. Без плагина CLI Nest
// не читает типы TypeScript, поэтому ограничения в схеме указываем явно.
export class CreateRoomDto {
  @ApiProperty({ example: 'Альфа', minLength: 1, maxLength: 100 })
  @IsString()
  @Length(1, 100)
  name: string;

  @ApiProperty({ example: 6, minimum: 1, maximum: 100 })
  @IsInt()
  @Min(1)
  @Max(100)
  capacity: number;

  @ApiPropertyOptional({ example: 3, minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  floor?: number;
}

export class RoomDto extends CreateRoomDto {
  @ApiProperty({ example: 1 })
  id: number;
}
