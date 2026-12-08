import { UserDirectory } from "#src/users/application/ports/user.directory.ts";
import type { UserId } from "#src/users/domain/user.entity.ts";
import { UserNotFoundError } from "#src/users/domain/user.errors.ts";
import { Effect } from "effect";

export const getUser = Effect.fn("getUser")(function* (id: UserId) {
  const userDirectory = yield* UserDirectory;
  const user = yield* userDirectory.findById(id);
  return yield* Effect.fromOption(user, () => new UserNotFoundError({ message: "User not found" }));
});
