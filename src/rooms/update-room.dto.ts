// TODO: DTO для PATCH — все поля CreateRoomDto, но необязательные, с теми же правилами.
// Не копируй поля руками: export class UpdateRoomDto extends PartialType(CreateRoomDto) {}
// (PartialType — из '@nestjs/mapped-types').
export class UpdateRoomDto {
  name?: string;
  capacity?: number;
  floor?: number;
}
