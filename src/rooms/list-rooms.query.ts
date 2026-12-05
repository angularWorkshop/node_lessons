// TODO: query-параметры GET /rooms. Всё в query приходит СТРОКАМИ — для чисел нужен
// @Type(() => Number) из 'class-transformer' перед проверками class-validator.
//   minCapacity — необязательное целое ≥ 1
//   sort        — необязательное: 'name' или 'capacity' (@IsIn)
//   limit       — целое 1..50, по умолчанию 10 (значение по умолчанию — инициализатор поля)
//   offset      — целое ≥ 0, по умолчанию 0
export class ListRoomsQuery {
  minCapacity?: number;
  sort?: 'name' | 'capacity';
  limit: number = 10;
  offset: number = 0;
}
