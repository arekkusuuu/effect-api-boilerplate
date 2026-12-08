import { ForbiddenError } from "#src/auth/domain/auth.errors.ts";
import { getPost } from "#src/posts/application/use-cases/get-post.use-case.ts";
import type { PostId } from "#src/posts/domain/post.entity.ts";
import type { AuthUser } from "#src/auth/domain/auth.entity.ts";
import { Effect } from "effect";

export const getEditablePost = Effect.fn("getEditablePost")(function* (
  actor: AuthUser,
  id: PostId,
) {
  const post = yield* getPost(id);
  if (post.authorId !== actor.id && actor.role !== "admin") {
    return yield* new ForbiddenError({
      message: "Only the author or an admin can change this post",
    });
  }
  return post;
});
