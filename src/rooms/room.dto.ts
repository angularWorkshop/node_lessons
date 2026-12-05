import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

// TODO: опиши поля для документации декораторами из '@nestjs/swagger':
//   name     — @ApiProperty({ example: 'Альфа', minLength: 1, maxLength: 100 })
//   capacity — @ApiProperty({ example: 6, minimum: 1, maximum: 100 })
//   floor    — @ApiPropertyOptional({ example: 3, minimum: 0 })
//   id (в RoomDto) — @ApiProperty({ example: 1 })
// Без @ApiProperty поле в схеме не появится: Nest не видит типы TypeScript.
export class CreateRoomDto {
  @IsString()
  @Length(1, 100)
  name: string;

  @IsInt()
  @Min(1)
  @Max(100)
  capacity: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  floor?: number;
}

export class RoomDto extends CreateRoomDto {
  id: number;
}
