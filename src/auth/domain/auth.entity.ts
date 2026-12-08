import { Role, UserId } from "#src/users/domain/user.entity.ts";
import { Schema } from "effect";

export class AuthUser extends Schema.Class<AuthUser>("AuthUser")({
  id: UserId,
  role: Role,
}) {}
