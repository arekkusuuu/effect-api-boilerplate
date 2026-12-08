import { PostRepository } from "#src/posts/application/ports/post.repository.ts";
import { getEditablePost } from "#src/posts/application/use-cases/get-editable-post.use-case.ts";
import type { PostId } from "#src/posts/domain/post.entity.ts";
import type { User } from "#src/users/domain/user.entity.ts";
import { Effect } from "effect";

export const deletePost = Effect.fn("deletePost")(function* (actor: User, id: PostId) {
  yield* getEditablePost(actor, id);
  const postRepository = yield* PostRepository;
  yield* postRepository.delete(id);
});
