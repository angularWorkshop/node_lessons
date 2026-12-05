/** Ошибка предметной области: знает свой код и HTTP-статус, но не знает про Nest. Как в S3. */
export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export class RoomNameTakenError extends DomainError {
  constructor(name: string) {
    super('ROOM_NAME_TAKEN', `Комната «${name}» уже есть`, 409);
  }
}
