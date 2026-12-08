import { Database } from "#src/_shared/database/database.service.ts";
import { PostRepository } from "#src/posts/application/ports/post.repository.ts";
import { type CreatePost, Post, PostId, type UpdatePost } from "#src/posts/domain/post.entity.ts";
import { PostNotFoundError } from "#src/posts/domain/post.errors.ts";
import { postsTable, type PostRow } from "#src/posts/infrastructure/database/posts.table.ts";
import { UserId } from "#src/users/domain/user.entity.ts";
import { desc, eq } from "drizzle-orm";
import { DateTime, Effect, Layer, Option } from "effect";

const toPost = (row: PostRow): Post =>
  new Post({
    id: PostId.make(row.id),
    authorId: UserId.make(row.authorId),
    title: row.title,
    content: row.content,
    createdAt: DateTime.fromDateUnsafe(row.createdAt),
    updatedAt: DateTime.fromDateUnsafe(row.updatedAt),
  });

export const DrizzlePostRepositoryLive = Layer.effect(
  PostRepository,
  Effect.gen(function* () {
    const db = yield* Database;

    const findAll = Effect.fn("PostRepository.findAll")(function* () {
      const rows = yield* db
        .select()
        .from(postsTable)
        .orderBy(desc(postsTable.createdAt))
        .pipe(Effect.orDie);
      return rows.map(toPost);
    });

    const findById = Effect.fn("PostRepository.findById")(function* (id: PostId) {
      const rows = yield* db
        .select()
        .from(postsTable)
        .where(eq(postsTable.id, id))
        .pipe(Effect.orDie);
      return Option.fromNullishOr(rows[0]).pipe(Option.map(toPost));
    });

    const create = Effect.fn("PostRepository.create")(function* (
      authorId: UserId,
      data: CreatePost,
    ) {
      const rows = yield* db
        .insert(postsTable)
        .values({ authorId, title: data.title, content: data.content })
        .returning()
        .pipe(Effect.orDie);
      const row = rows[0];
      if (row === undefined) return yield* Effect.die("INSERT ... RETURNING returned no rows");
      return toPost(row);
    });

    const update = Effect.fn("PostRepository.update")(function* (id: PostId, data: UpdatePost) {
      if (Object.keys(data).length === 0) {
        const post = yield* findById(id);
        if (Option.isNone(post)) return yield* new PostNotFoundError({ message: "Post not found" });
        return post.value;
      }
      const rows = yield* db
        .update(postsTable)
        .set(data)
        .where(eq(postsTable.id, id))
        .returning()
        .pipe(Effect.orDie);
      const row = rows[0];
      if (row === undefined) return yield* new PostNotFoundError({ message: "Post not found" });
      return toPost(row);
    });

    const remove = Effect.fn("PostRepository.delete")(function* (id: PostId) {
      const rows = yield* db
        .delete(postsTable)
        .where(eq(postsTable.id, id))
        .returning({ id: postsTable.id })
        .pipe(Effect.orDie);
      if (rows.length === 0) return yield* new PostNotFoundError({ message: "Post not found" });
    });

    return PostRepository.of({ findAll, findById, create, update, delete: remove });
  }),
);
