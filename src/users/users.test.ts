import { UserDirectory } from "#src/users/application/ports/user.directory.ts";
import { getUser } from "#src/users/application/use-cases/get-user.use-case.ts";
import { updateUserCustomData } from "#src/users/application/use-cases/update-user-custom-data.use-case.ts";
import { User, UserId } from "#src/users/domain/user.entity.ts";
import { UserNotFoundError } from "#src/users/domain/user.errors.ts";
import { describe, expect, it } from "@effect/vitest";
import { DateTime, Effect, Layer, Option } from "effect";

const alice = UserId.make("alice-sub");
const ghost = UserId.make("ghost-sub");

const InMemoryUserDirectory = Layer.effect(
  UserDirectory,
  Effect.sync(() => {
    const store = new Map<UserId, User>([
      [
        alice,
        new User({
          id: alice,
          username: "alice",
          name: null,
          primaryEmail: null,
          avatar: null,
          customData: {},
          createdAt: DateTime.nowUnsafe(),
        }),
      ],
    ]);
    return UserDirectory.of({
      findById: (id) => Effect.sync(() => Option.fromNullishOr(store.get(id))),
      updateCustomData: (id, data) =>
        Effect.suspend(() => {
          const current = store.get(id);
          if (!current) return Effect.fail(new UserNotFoundError({ message: "User not found" }));
          const user = new User({ ...current, customData: { ...current.customData, ...data } });
          store.set(id, user);
          return Effect.succeed(user);
        }),
    });
  }),
);

describe("users use cases", () => {
  it.effect("reads a user and updates its custom data", () =>
    Effect.gen(function* () {
      yield* updateUserCustomData(alice, { bio: "Hello" });
      const user = yield* getUser(alice);
      expect(user.username).toBe("alice");
      expect(user.customData.bio).toBe("Hello");
    }).pipe(Effect.provide(InMemoryUserDirectory)),
  );

  it.effect("fails with UserNotFoundError on an unknown id", () =>
    Effect.gen(function* () {
      expect((yield* Effect.flip(getUser(ghost)))._tag).toBe("UserNotFoundError");
      const error = yield* Effect.flip(updateUserCustomData(ghost, { bio: "x" }));
      expect(error._tag).toBe("UserNotFoundError");
    }).pipe(Effect.provide(InMemoryUserDirectory)),
  );
});
