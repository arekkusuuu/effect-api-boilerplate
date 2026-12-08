import { PostRepository } from "#src/posts/application/ports/post.repository.ts";
import type { CreatePost } from "#src/posts/domain/post.entity.ts";
import type { AuthUser } from "#src/auth/domain/auth.entity.ts";
import { Effect } from "effect";

export const createPost = Effect.fn("createPost")(function* (actor: AuthUser, data: CreatePost) {
  const postRepository = yield* PostRepository;
  return yield* postRepository.create(actor.id, data);
});
