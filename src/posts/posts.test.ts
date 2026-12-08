import { PostRepository } from "#src/posts/application/ports/post.repository.ts";
import { createPost } from "#src/posts/application/use-cases/create-post.use-case.ts";
import { deletePost } from "#src/posts/application/use-cases/delete-post.use-case.ts";
import { getPost } from "#src/posts/application/use-cases/get-post.use-case.ts";
import { getPosts } from "#src/posts/application/use-cases/get-posts.use-case.ts";
import { updatePost } from "#src/posts/application/use-cases/update-post.use-case.ts";
import { Post, PostId } from "#src/posts/domain/post.entity.ts";
import { PostNotFoundError } from "#src/posts/domain/post.errors.ts";
import { Email, PhoneNumber, type Role, User, UserId } from "#src/users/domain/user.entity.ts";
import { describe, expect, it } from "@effect/vitest";
import { DateTime, Effect, Layer, Option } from "effect";

const InMemoryPostRepository = Layer.effect(
  PostRepository,
  Effect.sync(() => {
    const store = new Map<PostId, Post>();
    const notFound = () => Effect.fail(new PostNotFoundError({ message: "Post not found" }));
    return PostRepository.of({
      findAll: () => Effect.sync(() => [...store.values()]),
      findById: (id) => Effect.sync(() => Option.fromNullishOr(store.get(id))),
      create: (authorId, data) =>
        Effect.sync(() => {
          const now = DateTime.nowUnsafe();
          const post = new Post({
            ...data,
            id: PostId.make(crypto.randomUUID()),
            authorId,
            createdAt: now,
            updatedAt: now,
          });
          store.set(post.id, post);
          return post;
        }),
      update: (id, data) =>
        Effect.suspend(() => {
          const current = store.get(id);
          if (!current) return notFound();
          const post = new Post({ ...current, ...data, updatedAt: DateTime.nowUnsafe() });
          store.set(id, post);
          return Effect.succeed(post);
        }),
      delete: (id) => (store.delete(id) ? Effect.void : notFound()),
    });
  }),
);

const makeUser = (role: Role) =>
  new User({
    id: UserId.make(crypto.randomUUID()),
    email: Email.make(`${crypto.randomUUID()}@example.com`),
    firstName: "Jane",
    lastName: "Doe",
    phoneNumber: PhoneNumber.make("0612345678"),
    role,
    createdAt: DateTime.nowUnsafe(),
  });

const alice = makeUser("user");
const bob = makeUser("user");
const admin = makeUser("admin");
const draft = { title: "Hello", content: "World" };

describe("posts use cases", () => {
  it.effect("creates, lists and reads a post", () =>
    Effect.gen(function* () {
      const created = yield* createPost(alice, draft);
      const found = yield* getPost(created.id);
      expect(found.authorId).toBe(alice.id);
      expect((yield* getPosts()).map((post) => post.id)).toEqual([created.id]);
    }).pipe(Effect.provide(InMemoryPostRepository)),
  );

  it.effect("lets the author and an admin change a post, not someone else", () =>
    Effect.gen(function* () {
      const created = yield* createPost(alice, draft);
      const forbidden = yield* Effect.flip(updatePost(bob, created.id, { title: "Hijacked" }));
      const updated = yield* updatePost(alice, created.id, { title: "Edited" });
      yield* deletePost(admin, created.id);
      expect(forbidden._tag).toBe("ForbiddenError");
      expect(updated.title).toBe("Edited");
      expect((yield* Effect.flip(getPost(created.id)))._tag).toBe("PostNotFoundError");
    }).pipe(Effect.provide(InMemoryPostRepository)),
  );

  it.effect("fails with PostNotFoundError on an unknown id", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(deletePost(admin, PostId.make(crypto.randomUUID())));
      expect(error._tag).toBe("PostNotFoundError");
    }).pipe(Effect.provide(InMemoryPostRepository)),
  );
});
