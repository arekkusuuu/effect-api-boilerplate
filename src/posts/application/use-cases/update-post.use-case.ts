import { PostRepository } from "#src/posts/application/ports/post.repository.ts";
import { getEditablePost } from "#src/posts/application/use-cases/get-editable-post.use-case.ts";
import type { PostId, UpdatePost } from "#src/posts/domain/post.entity.ts";
import type { AuthUser } from "#src/auth/domain/auth.entity.ts";
import { Effect } from "effect";

export const updatePost = Effect.fn("updatePost")(function* (
  actor: AuthUser,
  id: PostId,
  data: UpdatePost,
) {
  yield* getEditablePost(actor, id);
  const postRepository = yield* PostRepository;
  return yield* postRepository.update(id, data);
});
