import { UserDirectory } from "#src/users/application/ports/user.directory.ts";
import type { UserCustomData, UserId } from "#src/users/domain/user.entity.ts";
import { Effect } from "effect";

export const updateUserCustomData = Effect.fn("updateUserCustomData")(function* (
  id: UserId,
  data: UserCustomData,
) {
  const userDirectory = yield* UserDirectory;
  return yield* userDirectory.updateCustomData(id, data);
});
