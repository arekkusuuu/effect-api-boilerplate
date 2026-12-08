import { Schema } from "effect";

// Le `sub` du token Logto : une chaîne opaque, pas un UUID.
export const UserId = Schema.String.check(Schema.isMinLength(1)).pipe(Schema.brand("UserId"));
export type UserId = typeof UserId.Type;

export const Role = Schema.Literals(["user", "admin"]);
export type Role = typeof Role.Type;

// Les `customData` de Logto, typées ici : ajouter un champ ne demande que de toucher ce schéma.
export const UserCustomData = Schema.Struct({
  bio: Schema.optionalKey(Schema.String.check(Schema.isTrimmed(), Schema.isMaxLength(280))),
});
export type UserCustomData = typeof UserCustomData.Type;

export class User extends Schema.Class<User>("User")({
  id: UserId,
  username: Schema.NullOr(Schema.String),
  name: Schema.NullOr(Schema.String),
  primaryEmail: Schema.NullOr(Schema.String),
  avatar: Schema.NullOr(Schema.String),
  customData: UserCustomData,
  createdAt: Schema.DateTimeUtc,
}) {}
