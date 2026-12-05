// TODO: опиши правила декораторами class-validator (импорт из 'class-validator'):
//   name     — строка длиной 1..100            (@IsString, @Length)
//   capacity — целое 1..100                    (@IsInt, @Min, @Max)
//   floor    — необязательное целое ≥ 0        (@IsOptional, @IsInt, @Min)
export class CreateRoomDto {
  name: string;
  capacity: number;
  floor?: number;
}
