import { User } from "#src/users/domain/user.entity.ts";
import { Schema } from "effect";

export class GetUserDto extends Schema.Class<GetUserDto>("GetUserDto")({
  id: User.fields.id,
  username: User.fields.username,
  name: User.fields.name,
  primaryEmail: User.fields.primaryEmail,
  avatar: User.fields.avatar,
  customData: User.fields.customData,
  createdAt: User.fields.createdAt,
}) {}
