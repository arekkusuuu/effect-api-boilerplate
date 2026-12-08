import { PostRepository } from "#src/posts/application/ports/post.repository.ts";
import { Effect } from "effect";

export const getPosts = Effect.fn("getPosts")(function* () {
  const postRepository = yield* PostRepository;
  return yield* postRepository.findAll();
});
