import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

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
