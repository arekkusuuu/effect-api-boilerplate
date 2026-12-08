import { Api } from "#src/_shared/http/api.ts";
import { CurrentUser } from "#src/auth/infrastructure/http/authentication.middleware.ts";
import type { UserDirectory } from "#src/users/application/ports/user.directory.ts";
import { getUser } from "#src/users/application/use-cases/get-user.use-case.ts";
import { updateUserCustomData } from "#src/users/application/use-cases/update-user-custom-data.use-case.ts";
import type { User } from "#src/users/domain/user.entity.ts";
import { GetUserDto } from "#src/users/infrastructure/http/dtos/responses/get-user.dto.ts";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";

const toGetUserDto = (user: User) => new GetUserDto(user);

export const UsersHandlersLive = HttpApiBuilder.group(Api, "users", (handlers) =>
  Effect.gen(function* () {
    const ports = yield* Effect.context<UserDirectory>();
    const run = Effect.provideContext(ports);

    return handlers.handleAll({
      me: Effect.fn("users.me")(function* () {
        const actor = yield* CurrentUser;
        return toGetUserDto(yield* run(getUser(actor.id)));
      }),
      updateMe: Effect.fn("users.updateMe")(function* ({ payload }) {
        const actor = yield* CurrentUser;
        return toGetUserDto(yield* run(updateUserCustomData(actor.id, payload)));
      }),
    });
  }),
);
