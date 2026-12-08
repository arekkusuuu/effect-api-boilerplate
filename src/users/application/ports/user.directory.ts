import type { User, UserCustomData, UserId } from "#src/users/domain/user.entity.ts";
import type { UserNotFoundError } from "#src/users/domain/user.errors.ts";
import { Context, type Effect, type Option } from "effect";

// Les utilisateurs vivent chez Logto : l'API ne les stocke pas.
export class UserDirectory extends Context.Service<
  UserDirectory,
  {
    readonly findById: (id: UserId) => Effect.Effect<Option.Option<User>>;
    readonly updateCustomData: (
      id: UserId,
      data: UserCustomData,
    ) => Effect.Effect<User, UserNotFoundError>;
  }
>()("users/UserDirectory") {}
