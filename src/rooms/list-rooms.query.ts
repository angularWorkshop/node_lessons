import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class ListRoomsQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  minCapacity?: number;

  @IsOptional()
  @IsIn(['name', 'capacity'])
  sort?: 'name' | 'capacity';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 10;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset: number = 0;
}
